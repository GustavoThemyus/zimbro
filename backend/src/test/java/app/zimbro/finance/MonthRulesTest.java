package app.zimbro.finance;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;

class MonthRulesTest {
    LocalDate d(String s) { return LocalDate.parse(s); }
    YearMonth m(String s) { return YearMonth.parse(s); }
    MonthRules.Rule rule(String from, String mode, int day) { return new MonthRules.Rule(m(from), mode, day, null); }

    @Test void calendarByDefault() {
        var p = MonthRules.period(List.of(), m("2026-02"));
        assertEquals(d("2026-02-01"), p.start());
        assertEquals(d("2026-02-28"), p.end());
        assertEquals(m("2026-02"), MonthRules.labelOf(List.of(), d("2026-02-28")));
    }

    @Test void monthStartingOnDayFiveIsNamedAfterWhereItStarts() {
        var rules = List.of(rule("2026-01", "CLOSING", 5));
        var march = MonthRules.period(rules, m("2026-03"));
        assertEquals(d("2026-03-05"), march.start());
        assertEquals(d("2026-04-04"), march.end());
        // a purchase on 3 April still belongs to March; on 5 April it is April's
        assertEquals(m("2026-03"), MonthRules.labelOf(rules, d("2026-04-03")));
        assertEquals(m("2026-04"), MonthRules.labelOf(rules, d("2026-04-05")));
    }

    @Test void dayThirtyOneBecomesTheLastDayOfShortMonths() {
        var rules = List.of(rule("2026-01", "CUSTOM", 31));
        assertEquals(d("2026-02-28"), MonthRules.period(rules, m("2026-02")).start());
        assertEquals(d("2026-01-31"), MonthRules.period(rules, m("2026-01")).start());
        assertEquals(d("2026-02-27"), MonthRules.period(rules, m("2026-01")).end());
        assertEquals(d("2028-02-29"), MonthRules.period(rules, m("2028-02")).start());
    }

    @Test void aNewRuleLeavesOlderMonthsAsTheyWere() {
        // calendar until March, day 10 from April on
        var rules = List.of(rule("2026-04", "CUSTOM", 10));
        assertEquals(d("2026-02-01"), MonthRules.period(rules, m("2026-02")).start());
        assertEquals(d("2026-02-28"), MonthRules.period(rules, m("2026-02")).end());
        // March keeps its start and runs up to the day before April's new start: no gap, no overlap
        assertEquals(d("2026-03-01"), MonthRules.period(rules, m("2026-03")).start());
        assertEquals(d("2026-04-09"), MonthRules.period(rules, m("2026-03")).end());
        assertEquals(d("2026-04-10"), MonthRules.period(rules, m("2026-04")).start());
        assertEquals(m("2026-03"), MonthRules.labelOf(rules, d("2026-04-09")));
    }

    @Test void everyDayBelongsToExactlyOneMonth() {
        var rules = List.of(rule("2026-02", "CUSTOM", 28), rule("2026-05", "DUE", 3), rule("2026-08", "CALENDAR", 1));
        for (LocalDate day = d("2026-01-01"); day.isBefore(d("2027-01-01")); day = day.plusDays(1)) {
            var p = MonthRules.period(rules, MonthRules.labelOf(rules, day));
            assertFalse(day.isBefore(p.start()) || day.isAfter(p.end()), day.toString());
        }
        for (YearMonth x = m("2026-01"); x.isBefore(m("2026-12")); x = x.plusMonths(1))
            assertEquals(MonthRules.period(rules, x).end().plusDays(1), MonthRules.period(rules, x.plusMonths(1)).start(), x.toString());
    }
}
