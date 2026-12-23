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
        LocalDate first = from.withDayOfMonth(1).plusMonths(1);
        return first.withDayOfMonth(Math.min(anchorDay, first.lengthOfMonth()));
    }

    public static boolean withinBudget(BigDecimal spent, BigDecimal limit) { return spent.compareTo(limit) <= 0; }

    /** Contribution that lands the goal at or over its target. */
    public static boolean goalReached(BigDecimal saved, BigDecimal target) { return saved.compareTo(target) >= 0; }

    /** Ready-made goal pictures served by the app (frontend/public/goals/<key>.webp); credits in frontend/public/goals/CREDITS.txt. */
    public static final java.util.Set<String> GOAL_IMAGES = java.util.Set.of(
        "superacao-1", "superacao-2", "superacao-3", "superacao-4", "superacao-5", "superacao-6", "superacao-7", "superacao-8", "dinheiro-1", "dinheiro-2", "dinheiro-3", "dinheiro-4", "dinheiro-5", "dinheiro-6", "dinheiro-7", "dinheiro-8", "desenvolvimento-1", "desenvolvimento-2", "desenvolvimento-3", "desenvolvimento-4", "desenvolvimento-5", "desenvolvimento-6", "desenvolvimento-7", "desenvolvimento-8", "carreira-1", "carreira-2", "carreira-3", "carreira-4", "carreira-5", "carreira-6", "casamento-1", "casamento-2", "casamento-3", "casamento-4", "casamento-5", "casamento-6", "casamento-7", "carro-1", "carro-2", "carro-3", "carro-4", "carro-5", "carro-6", "carro-7", "carro-8", "notebook-1", "notebook-2", "notebook-3", "notebook-4", "notebook-5", "notebook-6", "casa-1", "casa-2", "casa-3", "casa-4", "casa-5", "casa-6", "viagem-1", "viagem-2", "viagem-3", "viagem-4", "viagem-5", "viagem-6", "estudo-1", "estudo-2", "estudo-3", "estudo-4", "estudo-5", "igreja-1", "igreja-2", "igreja-3", "igreja-4", "igreja-5", "igreja-6", "saude-1", "saude-2", "saude-3", "saude-4");
    public static final int GOAL_IMAGE_MAX = 400 * 1024;

    /** The picture's type from its first bytes, or null when it is not WebP, JPEG or PNG. */
    public static String imageMime(byte[] b) {
        if (b == null || b.length < 12) return null;
        if ((b[0] & 0xff) == 0xFF && (b[1] & 0xff) == 0xD8 && (b[2] & 0xff) == 0xFF) return "image/jpeg";
        if ((b[0] & 0xff) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
        if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        return null;
    }
}
