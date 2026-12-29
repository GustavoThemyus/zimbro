package app.zimbro.finance;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;

/** Pure finance rules: no database, no clock. */
public final class FinanceRules {
    private FinanceRules() {}

    public static final Set<String> CURRENCIES = Set.of("BRL", "USD", "EUR", "BTC", "ETH", "USDT", "SOL", "LTC");

    /** Consecutive days with at least one entry, counting back from {@code today} (today may still be empty: then from yesterday). */
    public static int streak(Set<LocalDate> daysWithEntries, LocalDate today) {
        LocalDate d = daysWithEntries.contains(today) ? today : today.minusDays(1);
        int n = 0;
        while (daysWithEntries.contains(d)) { n++; d = d.minusDays(1); }
        return n;
    }

    /** Bonus only when the streak lands on a multiple of 7 (7, 14, 21...). */
    public static boolean streakMilestone(int streak) { return streak > 0 && streak % 7 == 0; }

    /** Next occurrence after {@code from}. Monthly clamps to the last day of short months and keeps the original anchor day. */
    public static LocalDate nextOccurrence(String frequency, LocalDate from, int anchorDay) {
        if ("WEEKLY".equals(frequency)) return from.plusDays(7);
        if ("YEARLY".equals(frequency)) {
            LocalDate next = from.plusYears(1).withDayOfMonth(1);
            return next.withDayOfMonth(Math.min(anchorDay, next.lengthOfMonth()));
        }
        LocalDate first = from.withDayOfMonth(1).plusMonths(1);
        return first.withDayOfMonth(Math.min(anchorDay, first.lengthOfMonth()));
    }

    public static boolean withinBudget(BigDecimal spent, BigDecimal limit) { return spent.compareTo(limit) <= 0; }

    /** Contribution that lands the goal at or over its target. */
    public static boolean goalReached(BigDecimal saved, BigDecimal target) { return saved.compareTo(target) >= 0; }
}
