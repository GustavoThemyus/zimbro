package app.zimbro.finance;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class PayRulesTest {
    static LocalDate d(String s) { return LocalDate.parse(s); }

    @Test
    void monthlyFallsOnTheLastDayOfShortMonths() {
        assertEquals(List.of(d("2027-01-31"), d("2027-02-28"), d("2027-03-31")), PayRules.between("MONTHLY", List.of(31), d("2026-01-01"), d("2027-01-01"), d("2027-03-31")));
    }

    @Test
    void twiceAMonthGivesBothDaysInOrder() {
        assertEquals(List.of(d("2027-01-05"), d("2027-01-20"), d("2027-02-05")), PayRules.between("SEMIMONTHLY", List.of(20, 5), d("2026-01-01"), d("2027-01-01"), d("2027-02-10")));
    }

    @Test
    void weeklyAndBiweeklyCountFromTheFirstPayDay() {
        assertEquals(List.of(d("2027-01-08"), d("2027-01-15")), PayRules.between("WEEKLY", List.of(), d("2027-01-01"), d("2027-01-03"), d("2027-01-16")));
        assertEquals(List.of(d("2027-01-15"), d("2027-01-29")), PayRules.between("BIWEEKLY", List.of(), d("2027-01-01"), d("2027-01-10"), d("2027-01-30")));
        // nothing before the plan starts
        assertEquals(List.of(d("2027-01-01")), PayRules.between("WEEKLY", List.of(), d("2027-01-01"), d("2026-12-01"), d("2027-01-05")));
    }

    @Test
    void validShapes() {
        assertTrue(PayRules.valid("MONTHLY", List.of(5)));
        assertFalse(PayRules.valid("MONTHLY", List.of(5, 20)));
        assertTrue(PayRules.valid("SEMIMONTHLY", List.of(5, 20)));
        assertFalse(PayRules.valid("SEMIMONTHLY", List.of(5, 5)));
        assertTrue(PayRules.valid("WEEKLY", List.of()));
        assertFalse(PayRules.valid("MONTHLY", List.of(32)));
        assertFalse(PayRules.valid("DAILY", List.of()));
    }
}
