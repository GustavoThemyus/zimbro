package app.zimbro.gamification;

/** Pure rules for the slow, gentle progression. No I/O so it is trivially testable. */
public final class GamificationMath {

    public static final int MAX_LEVEL = 200;
    /** Highest rank index: one rank every 10 levels, level 200 is the 21st. */
    public static final int MAX_RANK = 20;

    // The step from level L to L+1 = (SCALE * (L^EXPONENT - (L-1)^EXPONENT)) * GROWTH^(L-1): the gentle power curve,
    // each step a further 0.2% dearer than the one before. At ~60 XP/day: level 10 in about a week, 50 in ~4 months,
    // 100 in ~13 months, 200 in ~4 years.
    private static final double SCALE = 13.8;
    private static final double EXPONENT = 1.6;
    private static final double GROWTH = 1.002;
    private static final double PENALTY_DECAY = 0.85;
    private static final long[] START = new long[MAX_LEVEL + 1];

    static {
        double total = 0;
        for (int l = 1; l <= MAX_LEVEL; l++) {
            START[l] = Math.round(total);
            total += SCALE * (Math.pow(l, EXPONENT) - Math.pow(l - 1, EXPONENT)) * Math.pow(GROWTH, l - 1);
        }
    }

    private GamificationMath() {}

    /** XP required to go from level (n) to (n+1). Not defined at the level cap. */
    public static long xpForStep(int level) {
        if (level < 1 || level >= MAX_LEVEL) throw new IllegalArgumentException("level must be in 1.." + (MAX_LEVEL - 1));
        return START[level + 1] - START[level];
    }

    /** Total XP at which a given level starts. Level 1 starts at 0. */
    public static long xpAtLevelStart(int level) {
        if (level < 1 || level > MAX_LEVEL) throw new IllegalArgumentException("level must be in 1.." + MAX_LEVEL);
        return START[level];
    }

    public static LevelInfo levelOf(long totalXp) {
        long xp = Math.max(0, totalXp);
        int level = 1;
        while (level < MAX_LEVEL && xp >= START[level + 1]) level++;
        if (level == MAX_LEVEL) {
            long full = START[MAX_LEVEL] - START[MAX_LEVEL - 1];
            return new LevelInfo(MAX_LEVEL, full, full); // capped: the bar stays full
        }
        return new LevelInfo(level, xp - START[level], START[level + 1] - START[level]);
    }

    /** One rank every 10 levels: levels 1-9 are rank 0, 10-19 rank 1, ... 200 is rank 20. */
    public static int rankIndex(int level) {
        return Math.min(MAX_RANK, Math.max(0, level) / 10);
    }

    /** Token multiplier in percent. Finance is intentionally the strongest. */
    public static int tokenPercent(Module module) {
        return switch (module) {
            case FINANCE -> 250;
            case ROUTINE, TRAINING, BJJ -> 100;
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
