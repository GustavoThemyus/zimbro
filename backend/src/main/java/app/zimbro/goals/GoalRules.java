package app.zimbro.goals;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Set;

/** Pure rules of personal and professional goals: how far along they are and when they count as reached. */
public final class GoalRules {
    private GoalRules() {}

    public static final Set<String> AREAS = Set.of("PERSONAL", "PROFESSIONAL", "FINANCIAL", "HEALTH", "STUDY", "RELATIONSHIP", "OTHER"), MODES = Set.of("STEPS", "NUMBER");
    public static final int AREAS_MAX = 4;
    public static final int NAME_MAX = 80, WHY_MAX = 280, UNIT_MAX = 20, STEP_MAX = 120, STEPS_MAX = 30, HABITS_MAX = 5;
    public static final BigDecimal NUMBER_MAX = new BigDecimal("999999999");

    /** Rewards: a step and a day's progress pay a little (capped per day); reaching the goal pays once. */
    public static final int STEP_TOKENS = 1, STEP_XP = 4, STEPS_PER_DAY = 5;
    public static final int PROGRESS_TOKENS = 1, PROGRESS_XP = 2, PROGRESS_PER_DAY = 3;
    public static final int DONE_TOKENS = 15, DONE_XP = 50;

    /** 0…1. Steps: ticked over total (no steps yet is 0). Number: current over target, capped at 1. */
    public static double progress(String mode, int done, int total, BigDecimal current, BigDecimal target) {
        if ("NUMBER".equals(mode)) {
            if (target == null || target.signum() <= 0 || current == null) return 0;
            return Math.min(1, current.divide(target, 6, RoundingMode.HALF_UP).doubleValue());
        }
        return total == 0 ? 0 : (double) done / total;
    }

    /** Reached: every step ticked (at least one step), or the number at or over its target. */
    public static boolean reached(String mode, int done, int total, BigDecimal current, BigDecimal target) {
        if ("NUMBER".equals(mode)) return target != null && current != null && target.signum() > 0 && current.compareTo(target) >= 0;
        return total > 0 && done == total;
    }

    /** Reached when every part that is on is reached (and at least one is on). money: its Finance savings goal is reached. */
    public static boolean reachedAll(boolean steps, int done, int total, boolean number, BigDecimal current, BigDecimal target, boolean money, boolean moneyReached) {
        if (!steps && !number && !money) return false;
        return (!steps || reached("STEPS", done, total, null, null)) && (!number || reached("NUMBER", 0, 0, current, target)) && (!money || moneyReached);
    }

    /** A number the user typed for a target or the current value: not negative, not huge, at most 2 decimals. */
    public static boolean validNumber(BigDecimal v) {
        return v != null && v.signum() >= 0 && v.compareTo(NUMBER_MAX) <= 0 && v.stripTrailingZeros().scale() <= 2;
    }
}
