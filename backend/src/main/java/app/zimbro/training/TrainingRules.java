package app.zimbro.training;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Map;
import java.util.Set;

/** Pure training rules: no database, no clock. */
public final class TrainingRules {
    private TrainingRules() {}

    private static final Set<Integer> WEEK_MILESTONES = Set.of(4, 8, 12, 26, 52);
    public static final Set<String> BELTS = Set.of("WHITE", "BLUE", "PURPLE", "BROWN", "BLACK");

    public static LocalDate weekStart(LocalDate d) { return d.with(DayOfWeek.MONDAY); }

    /** Epley estimate of the one-rep max, rounded to 2 decimals. Compares sets of different reps fairly. */
    public static double e1rm(double weight, int reps) {
        return Math.round(weight * (1 + reps / 30.0) * 100.0) / 100.0;
    }

    /** A record only counts when there was a previous best to beat (the first log of an exercise is a baseline). */
    public static boolean isRecord(Double previousBest, double candidate) {
        return previousBest != null && previousBest > 0 && candidate > previousBest + 0.004;
    }

    public static boolean weekMet(int trainedDays, int goal) { return trainedDays >= goal; }

    /**
     * Consecutive weeks meeting the goal, ending at the last finished week.
     * The current week still in progress never breaks the streak; it adds 1 once it is met.
     */
    public static int weekStreak(Map<LocalDate, Integer> daysByMonday, int goal, LocalDate currentMonday, LocalDate firstMonday) {
        int n = 0;
        if (weekMet(daysByMonday.getOrDefault(currentMonday, 0), goal)) n++;
        for (LocalDate w = currentMonday.minusWeeks(1); !w.isBefore(firstMonday); w = w.minusWeeks(1)) {
            if (weekMet(daysByMonday.getOrDefault(w, 0), goal)) n++; else break;
        }
        return n;
    }

    public static boolean streakMilestone(int weeks) { return WEEK_MILESTONES.contains(weeks); }
}
