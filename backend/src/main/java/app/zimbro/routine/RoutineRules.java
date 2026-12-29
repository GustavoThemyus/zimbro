package app.zimbro.routine;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Map;
import java.util.Set;

/** Pure routine rules: no database, no clock. */
public final class RoutineRules {
    /** A habit done on 66 days counts as formed (the usual time it takes a habit to become automatic); paid once. */
    public static final int FORMED_DAYS = 66, FORMED_TOKENS = 10, FORMED_XP = 30;

    private RoutineRules() {}

    public static final String DONE = "DONE", SKIP = "SKIP";
    private static final Set<Integer> DAY_MILESTONES = Set.of(7, 14, 30, 60, 100, 200, 365);
    private static final Set<Integer> WEEK_MILESTONES = Set.of(4, 8, 12, 26, 52);

    /** weekdays is a 7-char mask, Monday first: "1111100" = Monday to Friday. */
    public static boolean scheduled(String frequency, String weekdays, LocalDate day) {
        return switch (frequency) {
            case "DAILY", "TIMES_PER_WEEK" -> true;
            case "WEEKDAYS" -> weekdays.charAt(day.getDayOfWeek().getValue() - 1) == '1';
            default -> false;
        };
    }

    public static LocalDate weekStart(LocalDate d) { return d.with(DayOfWeek.MONDAY); }

    /**
     * State of one habit on one day, for the month grid: DONE, SKIP (wildcard), EXCUSED (day with an excuse),
     * MISSED (was due and the day is over), OPEN (due today, or a weekly-count habit not done that day),
     * OFF (not due: other weekday, before the habit existed, or in the future).
     */
    public static String cell(String frequency, String weekdays, LocalDate created, String logStatus, boolean excused, LocalDate day, LocalDate today) {
        if (day.isBefore(created) || day.isAfter(today)) return "OFF";
        if ("DONE".equals(logStatus)) return "DONE";
        if ("SKIP".equals(logStatus)) return "SKIP";
        boolean weekly = "TIMES_PER_WEEK".equals(frequency);
        if (!weekly && !scheduled(frequency, weekdays, day)) return "OFF";
        if (excused) return "EXCUSED";
        if (weekly || day.equals(today)) return "OPEN";
        return "MISSED";
    }

    /**
     * One habit over [from, to], counted up to today: {done, met, due}. Met counts done, wildcard and excused days.
     * Fixed-day habits: due is every scheduled day already over, plus today once it is met.
     * Weekly-count habits: due is the weekly target spread over the days that went by (rounded), met is capped by it.
     */
    public static int[] monthScore(String frequency, String weekdays, int timesPerWeek, LocalDate created,
                                   java.util.Map<LocalDate, String> logs, java.util.Set<LocalDate> excused,
                                   LocalDate from, LocalDate to, LocalDate today) {
        LocalDate start = from.isBefore(created) ? created : from;
        LocalDate end = to.isAfter(today) ? today : to;
        int done = 0, met = 0, due = 0;
        if (end.isBefore(start)) return new int[] { 0, 0, 0 };
        boolean weekly = "TIMES_PER_WEEK".equals(frequency);
        int days = 0;
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            String st = logs.get(d);
            boolean isDone = "DONE".equals(st), ok = isDone || "SKIP".equals(st) || excused.contains(d);
            if (isDone) done++;
            if (weekly) { if (isDone || "SKIP".equals(st)) met++; days++; continue; }
            if (!scheduled(frequency, weekdays, d)) continue;
            if (d.equals(today) && !ok) continue;
            due++;
            if (ok) met++;
        }
        if (weekly) { due = Math.max(met > 0 ? 1 : 0, Math.round(timesPerWeek * days / 7f)); met = Math.min(met, due); }
        return new int[] { done, met, due };
    }

    public static final java.util.List<String> SHIFTS = java.util.List.of("MORNING", "AFTERNOON", "NIGHT");

    /**
     * Part of the day at a local time: morning until noon, afternoon until 18:00, night after that and also in the
     * small hours before the user's day starts (02:00 with a 04:00 day start still belongs to last night).
     */
    public static String shiftAt(java.time.LocalTime t, java.time.LocalTime dayStart) {
        if (t.isBefore(dayStart) && dayStart.isBefore(java.time.LocalTime.NOON)) return "NIGHT";
        if (t.isBefore(java.time.LocalTime.NOON)) return "MORNING";
        if (t.isBefore(java.time.LocalTime.of(18, 0))) return "AFTERNOON";
        return "NIGHT";
    }

    /**
     * Current streak: days for DAILY/WEEKDAYS, weeks for TIMES_PER_WEEK.
     * A skipped (wildcard) or excused day neither adds nor breaks. Today still open never breaks.
     */
    public static int streak(String frequency, String weekdays, int timesPerWeek, Map<LocalDate, String> logs, Set<LocalDate> excused, LocalDate today, LocalDate createdOn) {
        int n = 0;
        if ("TIMES_PER_WEEK".equals(frequency)) {
            LocalDate w = weekStart(today);
            for (int i = 0; i < 80 && !w.plusDays(6).isBefore(createdOn); i++, w = w.minusWeeks(1)) {
                int count = 0;
                for (int k = 0; k < 7; k++) {
                    String s = logs.get(w.plusDays(k));
                    if (s != null) count++; else if (excused.contains(w.plusDays(k))) count++;
                }
                if (count >= timesPerWeek) n++;
                else if (!w.equals(weekStart(today))) break;
            }
            return n;
        }
        for (LocalDate d = today; !d.isBefore(createdOn) && today.toEpochDay() - d.toEpochDay() < 800; d = d.minusDays(1)) {
            if (!scheduled(frequency, weekdays, d)) continue;
            String s = logs.get(d);
            if (DONE.equals(s)) n++;
            else if (SKIP.equals(s) || excused.contains(d)) continue;
            else if (!d.equals(today)) break;
        }
        return n;
    }

    public static final java.util.List<String> KINDS = java.util.List.of("HEALTH", "MIND", "STUDY", "WORK", "FAITH", "HOME", "SOCIAL", "FINANCE", "OTHER");

    /** Day-streak milestones and their small bonus: {tokens, xp}. */
    public static final Map<Integer, int[]> DAY_STREAK_BONUS = Map.of(7, new int[] { 3, 10 }, 30, new int[] { 8, 25 }, 100, new int[] { 20, 60 });

    /** A habit as the day streak sees it. */
    public record Sched(String frequency, String weekdays, LocalDate created, Map<LocalDate, String> logs) {}
    /** days: the run's length; last: its most recent counted day (null when there is none). */
    public record DayStreak(int days, LocalDate last) {}

    /**
     * Days in a row where every habit scheduled that day (DAILY/WEEKDAYS, already started) was done or skipped, with at least one done.
     * A day with nothing scheduled, an excused day or one only skipped neither adds nor breaks; today still open never breaks.
     */
    public static DayStreak dayStreak(java.util.List<Sched> habits, Set<LocalDate> excused, LocalDate today) {
        var daily = habits.stream().filter((h) -> !"TIMES_PER_WEEK".equals(h.frequency())).toList();
        LocalDate first = daily.stream().map(Sched::created).min(LocalDate::compareTo).orElse(today.plusDays(1));
        int n = 0;
        LocalDate last = null;
        for (LocalDate d = today; !d.isBefore(first) && today.toEpochDay() - d.toEpochDay() < 800; d = d.minusDays(1)) {
            if (excused.contains(d)) continue;
            int due = 0, done = 0, covered = 0;
            for (Sched h : daily) {
                if (d.isBefore(h.created()) || !scheduled(h.frequency(), h.weekdays(), d)) continue;
                due++;
                String s = h.logs().get(d);
                if (DONE.equals(s)) { done++; covered++; } else if (SKIP.equals(s)) covered++;
            }
            if (due == 0) continue;
            if (covered < due) { if (d.equals(today)) continue; break; }
            if (done == 0) continue;
            n++;
            if (last == null) last = d;
        }
        return new DayStreak(n, last);
    }

    public static boolean streakMilestone(String frequency, int streak) {
        return "TIMES_PER_WEEK".equals(frequency) ? WEEK_MILESTONES.contains(streak) : DAY_MILESTONES.contains(streak);
    }

    /** Did this habit fully count for the week starting {@code monday}? Habits created later do not apply. */
    public static boolean weekMet(String frequency, String weekdays, int timesPerWeek, Map<LocalDate, String> logs, Set<LocalDate> excused, LocalDate monday, LocalDate createdOn) {
        int count = 0;
        for (int k = 0; k < 7; k++) {
            LocalDate d = monday.plusDays(k);
            if (d.isBefore(createdOn)) continue;
            boolean covered = logs.containsKey(d) || excused.contains(d);
            if ("TIMES_PER_WEEK".equals(frequency)) { if (covered) count++; }
            else if (scheduled(frequency, weekdays, d) && !covered) return false;
        }
        return !"TIMES_PER_WEEK".equals(frequency) || count >= timesPerWeek;
    }

    /** True when the habit has at least one applicable day that week (so an empty week never "completes"). */
    public static boolean appliesToWeek(LocalDate monday, LocalDate createdOn) { return !monday.plusDays(6).isBefore(createdOn); }

    /** A project pays a bonus when its last open task is done, if it has at least this many tasks (a one-task project is just a task). */
    public static final int PROJECT_MIN_TASKS = 2;
    /** At most this many project bonuses a day, so splitting work into tiny projects can't farm them. */
    public static final int MAX_PROJECT_BONUSES_PER_DAY = 3;
    /** Project bonus: grows with the number of tasks and stops at 30 tokens / 120 XP. */
    public static int projectTokens(int tasks) { return Math.min(30, 5 + 2 * tasks); }
    public static int projectXp(int tasks) { return Math.min(120, 20 + 5 * tasks); }

    public static int taskTokens(String priority, boolean onTime) {
        int base = switch (priority) { case "HIGH" -> 3; case "LOW" -> 1; default -> 2; };
        return base + (onTime ? 1 : 0);
    }
    public static int taskXp(String priority, boolean onTime) {
        int base = switch (priority) { case "HIGH" -> 14; case "LOW" -> 4; default -> 8; };
        return base + (onTime ? 4 : 0);
    }
}
