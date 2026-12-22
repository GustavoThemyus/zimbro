package app.zimbro.gamification;

/** Pure rules for the slow, gentle progression. No I/O so it is trivially testable. */
public final class GamificationMath {

    private static final double BASE_XP = 100.0;
    private static final double GROWTH = 1.15;
    private static final double PENALTY_DECAY = 0.85;

    private GamificationMath() {}

    /** XP required to go from level (n) to (n+1). Level 1 -> 2 costs 100. */
    public static long xpForStep(int level) {
        if (level < 1) throw new IllegalArgumentException("level must be >= 1");
        return Math.round(BASE_XP * Math.pow(GROWTH, level - 1));
    }

    /** Total XP at which a given level starts. Level 1 starts at 0. */
    public static long xpAtLevelStart(int level) {
        long total = 0;
        for (int l = 1; l < level; l++) total += xpForStep(l);
        return total;
    }

    public static LevelInfo levelOf(long totalXp) {
        long xp = Math.max(0, totalXp);
        int level = 1;
        long remaining = xp;
        while (remaining >= xpForStep(level)) {
            remaining -= xpForStep(level);
            level++;
        }
        return new LevelInfo(level, remaining, xpForStep(level));
    }

    /** Token multiplier in percent. Finance is intentionally the strongest. */
    public static int tokenPercent(Module module) {
        return switch (module) {
            case FINANCE -> 250;
            case ROUTINE, TRAINING -> 100;
            case SYSTEM -> 100;
        };
    }

    public static int tokensFor(Module module, int baseTokens) {
        return (int) Math.round(baseTokens * tokenPercent(module) / 100.0);
    }

    /**
     * Slow, decaying penalty: nothing during the grace period, then a small loss
     * that shrinks each extra day, never above the daily cap, never below 1 once active.
     */
    public static int penaltyTokens(int overdueDays, int graceDays, int base, int dailyCap) {
        if (overdueDays <= graceDays || base <= 0 || dailyCap <= 0) return 0;
        int n = overdueDays - graceDays - 1;
        int raw = (int) Math.max(1, Math.round(base * Math.pow(PENALTY_DECAY, n)));
        return Math.min(raw, dailyCap);
    }

    /** Never lets the balance fall below the user's floor. */
    public static int clampLoss(long balance, int floor, int loss) {
        long room = Math.max(0, balance - Math.max(0, floor));
        return (int) Math.min(loss, room);
    }

    public record LevelInfo(int level, long xpIntoLevel, long xpForNext) {}
}
