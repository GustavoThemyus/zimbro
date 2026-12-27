package app.zimbro.finance;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * How the user's financial month is cut. Every mode comes down to "the month starts on day N": 1 (calendar), a chosen day (payday),
 * or a card's closing or due day. A month is named after the month it starts in: with day 5, "2026-03" runs 5 Mar to 4 Apr.
 * <p>
 * Rules form a history: each applies from its label on, so older months keep the cut they had. Month L starts on day N of L
 * (by L's rule) and ends the day before month L+1 starts, so there are never gaps or overlaps when a rule changes.
 */
public final class MonthRules {
    private MonthRules() {}

    public static final Set<String> MODES = Set.of("CALENDAR", "CLOSING", "DUE", "CUSTOM");

    /** from: the first month label (yyyy-MM) the rule applies to. day: the day the month starts on. */
    public record Rule(YearMonth from, String mode, int day, UUID cardId) {}
    public record Period(String label, LocalDate start, LocalDate end) {}

    public static final Rule CALENDAR = new Rule(YearMonth.of(1970, 1), "CALENDAR", 1, null);

    /** Day N of the month, or its last day when the month is shorter (31 in February is the 28th or 29th). */
    public static LocalDate clamp(YearMonth m, int day) { return m.atDay(Math.min(Math.max(1, day), m.lengthOfMonth())); }

    /** The rule in force for a label. rules: oldest first. */
    public static Rule ruleFor(List<Rule> rules, YearMonth label) {
        Rule r = CALENDAR;
        for (Rule x : rules) if (!x.from().isAfter(label)) r = x;
        return r;
    }

    public static LocalDate start(List<Rule> rules, YearMonth label) { return clamp(label, ruleFor(rules, label).day()); }

    public static Period period(List<Rule> rules, YearMonth label) {
        return new Period(label.toString(), start(rules, label), start(rules, label.plusMonths(1)).minusDays(1));
    }

    /** The month a day belongs to: its own calendar month once that month has started, else the one before. */
    public static YearMonth labelOf(List<Rule> rules, LocalDate day) {
        YearMonth ym = YearMonth.from(day);
        return day.isBefore(start(rules, ym)) ? ym.minusMonths(1) : ym;
    }
}
