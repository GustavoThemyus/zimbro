package app.zimbro.finance;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Pay days of a plan, pure. MONTHLY and SEMIMONTHLY use days of the month (a 31 in a short month falls on its last day);
 * WEEKLY repeats every 7 days and BIWEEKLY every 14, both counted from the plan's first pay day.
 */
public final class PayRules {
    private PayRules() {}

    public static List<LocalDate> between(String cadence, List<Integer> days, LocalDate start, LocalDate from, LocalDate to) {
        List<LocalDate> out = new ArrayList<>();
        if (to.isBefore(from)) return out;
        LocalDate lo = from.isBefore(start) ? start : from;
        switch (cadence) {
            case "WEEKLY", "BIWEEKLY" -> {
                int step = "WEEKLY".equals(cadence) ? 7 : 14;
                long skip = Math.max(0, java.time.temporal.ChronoUnit.DAYS.between(start, lo) / step);
                for (LocalDate d = start.plusDays(skip * step); !d.isAfter(to); d = d.plusDays(step)) if (!d.isBefore(lo)) out.add(d);
            }
            default -> {
                for (LocalDate m = lo.withDayOfMonth(1); !m.isAfter(to); m = m.plusMonths(1)) {
                    for (int day : days.stream().sorted().distinct().toList()) {
                        LocalDate d = m.withDayOfMonth(Math.min(day, m.lengthOfMonth()));
                        if (!d.isBefore(lo) && !d.isAfter(to) && !out.contains(d)) out.add(d);
                    }
                }
            }
        }
        return out;
    }

    /** Checks a plan's shape: one day for MONTHLY, two different days for SEMIMONTHLY, none for the weekly kinds; days 1..31. */
    public static boolean valid(String cadence, List<Integer> days) {
        if (days.stream().anyMatch((d) -> d == null || d < 1 || d > 31)) return false;
        return switch (cadence) {
            case "MONTHLY" -> days.size() == 1;
            case "SEMIMONTHLY" -> days.size() == 2 && !days.get(0).equals(days.get(1));
            case "WEEKLY", "BIWEEKLY" -> days.isEmpty();
            default -> false;
        };
    }
}
