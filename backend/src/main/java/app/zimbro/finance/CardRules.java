package app.zimbro.finance;

import java.time.LocalDate;
import java.time.YearMonth;

/**
 * A credit card's invoice by its rule. The invoice that closes on day N takes purchases from the previous closing day up to the day
 * before (a purchase on the closing day itself goes into the next one, as banks do). It is due on the first due day after it closes.
 */
public final class CardRules {
    private CardRules() {}

    public record Cut(LocalDate start, LocalDate end) {
        public LocalDate closesOn() { return end.plusDays(1); }
    }

    public static Cut periodOf(int closingDay, LocalDate day) {
        YearMonth ym = YearMonth.from(day);
        LocalDate thisClosing = MonthRules.clamp(ym, closingDay);
        YearMonth startMonth = day.isBefore(thisClosing) ? ym.minusMonths(1) : ym;
        return new Cut(MonthRules.clamp(startMonth, closingDay), MonthRules.clamp(startMonth.plusMonths(1), closingDay).minusDays(1));
    }

    public static LocalDate dueOf(LocalDate periodEnd, int dueDay) {
        LocalDate closes = periodEnd.plusDays(1);
        LocalDate due = MonthRules.clamp(YearMonth.from(closes), dueDay);
        return due.isAfter(closes) ? due : MonthRules.clamp(YearMonth.from(closes).plusMonths(1), dueDay);
    }
}
