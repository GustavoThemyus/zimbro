package app.zimbro.achievements;

import app.zimbro.gamification.Module;

/**
 * The fixed catalogue: each achievement has one to three tiers over one metric. The last tier is always gold:
 * with three tiers they are bronze, silver, gold; with two, silver and gold; with one, gold only.
 * Names live in the frontend (i18n); here only the code, the metric and the thresholds.
 */
public enum Achievement {
    // routine
    HABITS_DONE(Module.ROUTINE, "habit_done", 10, 100, 1000),
    HABIT_STREAK(Module.ROUTINE, "habit_streak_best", 7, 30, 100),
    FULL_DAYS(Module.ROUTINE, "full_days", 7, 30, 180),
    FULL_WEEKS(Module.ROUTINE, "full_weeks", 1, 8, 26),
    TASKS_DONE(Module.ROUTINE, "tasks_done", 10, 100, 500),
    TASKS_ON_TIME(Module.ROUTINE, "tasks_on_time", 10, 50, 250),
    PROJECTS_DONE(Module.ROUTINE, "projects_done", 1, 5, 20),
    NO_WILDCARD_MONTHS(Module.ROUTINE, "months_no_wildcard", 1, 3, 12),
    DEEP_ROOTS(Module.ROUTINE, "habit_max_done", 30, 90, 365),
    BROAD_FRONT(Module.ROUTINE, "habits_same_day", 3, 5, 8),
    DAY_CHAIN(Module.ROUTINE, "full_day_streak", 7, 30, 100),
    MANY_AREAS(Module.ROUTINE, "habit_kinds", 2, 4, 6),
    AHEAD_OF_TIME(Module.ROUTINE, "tasks_early", 5, 25, 100),
    PRAYER_DAYS(Module.ROUTINE, "prayer_days", 7, 60, 365),
    READING_DAYS(Module.ROUTINE, "reading_days", 7, 60, 300),
    BOOKS_DONE(Module.ROUTINE, "books_done", 1, 5, 20),
    // finance (rewards go through the finance multiplier)
    ENTRIES(Module.FINANCE, "tx_count", 30, 300, 2000),
    LOG_STREAK(Module.FINANCE, "tx_streak_best", 7, 30, 100),
    BUDGET_MONTHS(Module.FINANCE, "budget_months", 1, 3, 12),
    GOALS_DONE(Module.FINANCE, "goals_done", 1, 3, 10),
    CONTRIBUTIONS(Module.FINANCE, "contributions", 5, 25, 100),
    BLUE_MONTHS(Module.FINANCE, "blue_months", 1, 6, 24),
    IMPORTED(Module.FINANCE, "imported", 20, 200, 1000),
    LIMITED_CATEGORIES(Module.FINANCE, "limited_categories", 1, 3, 6),
    PAYDAYS(Module.FINANCE, "pay_received", 1, 12, 48),
    INVOICES_ON_TIME(Module.FINANCE, "invoices_on_time", 1, 6, 24),
    SUBSCRIPTIONS_MAPPED(Module.FINANCE, "subs_tracked", 1, 5, 10),
    CATEGORIES_USED(Module.FINANCE, "categories_used", 5, 12, 25),
    // training
    SESSIONS(Module.TRAINING, "sessions", 10, 100, 500),
    STRENGTH(Module.TRAINING, "strength", 10, 100, 300),
    BJJ(Module.BJJ, "bjj", 10, 100, 300),
    WEEKS_MET(Module.TRAINING, "weeks_met", 1, 12, 52),
    MINUTES(Module.TRAINING, "minutes", 600, 6000, 30000),
    SETS(Module.TRAINING, "sets", 50, 500, 3000),
    MAT_WEEKS(Module.BJJ, "bjj_weeks", 4, 26, 52),
    BELT(Module.BJJ, "belt", 1, 3, 4), // blue, brown, black
    LONG_SESSIONS(Module.TRAINING, "long_sessions", 5, 25, 100),
    TRAINING_DAYS_RUN(Module.TRAINING, "train_streak_best", 3, 7, 14),
    WATER_DAYS(Module.TRAINING, "water_days", 7, 60, 300),
    MEALS_LOGGED(Module.TRAINING, "food_days", 7, 60, 300),
    WEIGH_INS(Module.TRAINING, "weigh_ins", 4, 26, 104),
    // daily closing
    CLOSED_DAYS(Module.SYSTEM, "closed_days", 7, 60, 365),
    CLOSING_STREAK(Module.SYSTEM, "closing_streak_best", 7, 30, 100),
    POSITIVE_ANSWERS(Module.SYSTEM, "positive_answers", 25, 250, 1500),
    FULL_CLOSINGS(Module.SYSTEM, "full_closings", 7, 30, 180),
    CAUGHT_UP(Module.SYSTEM, "caught_up", 5, 25, 100),
    // general
    LEVEL(Module.SYSTEM, "level", 10, 50, 100),
    RANK(Module.SYSTEM, "rank", 3, 8, 13), // Sargento, Major, Marechal
    TREASURE(Module.SYSTEM, "tokens_earned", 500, 5000, 25000),
    BALANCE(Module.SYSTEM, "min_module_level", 5, 20, 50),
    PRESENCE(Module.SYSTEM, "active_days", 30, 180, 730),
    LIFE_GOALS(Module.SYSTEM, "life_goals_done", 1, 3, 10),
    GOAL_STEPS(Module.SYSTEM, "goal_steps_done", 10, 50, 200),
    COLLECTOR(Module.SYSTEM, "items_owned", 1, 5, 15);

    public final Module module;
    public final String metric;
    private final long[] thresholds;

    Achievement(Module module, String metric, long... thresholds) {
        if (thresholds.length < 1 || thresholds.length > 3) throw new IllegalArgumentException("1 to 3 tiers");
        this.module = module; this.metric = metric; this.thresholds = thresholds.clone();
    }

    public int tiers() { return thresholds.length; }
    public long threshold(int tier) { return thresholds[tier - 1]; }
    public long[] thresholds() { return thresholds.clone(); }

    /** Highest tier (0..tiers()) reached by this metric value. */
    public int tierFor(long value) {
        int t = 0;
        for (int i = 0; i < thresholds.length; i++) if (value >= thresholds[i]) t = i + 1;
        return t;
    }

    /** Medal of a tier on the bronze(1)/silver(2)/gold(3) scale: the last tier is always gold. */
    public int medal(int tier) { return tier + (3 - thresholds.length); }

    /** Reward per tier: bronze 10 tokens / 15 XP, silver 30 / 40, gold 80 / 100 (finance multiplier applies on top). */
    public static int tokens(int tier) { return switch (tier) { case 1 -> 10; case 2 -> 30; default -> 80; }; }
    public static int xp(int tier) { return switch (tier) { case 1 -> 15; case 2 -> 40; default -> 100; }; }
}
