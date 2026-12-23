package app.zimbro.finance;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;
import org.junit.jupiter.api.Test;

class FinanceRulesTest {
    LocalDate d(String s) { return LocalDate.parse(s); }

    @Test void streakCountsBackFromToday() {
        assertEquals(3, FinanceRules.streak(Set.of(d("2026-01-10"), d("2026-01-09"), d("2026-01-08")), d("2026-01-10")));
    }
    @Test void streakSurvivesAnEmptyToday() {
        assertEquals(2, FinanceRules.streak(Set.of(d("2026-01-09"), d("2026-01-08")), d("2026-01-10")));
    }
    @Test void streakBreaksOnAGap() {
        assertEquals(1, FinanceRules.streak(Set.of(d("2026-01-10"), d("2026-01-08")), d("2026-01-10")));
        assertEquals(0, FinanceRules.streak(Set.of(d("2026-01-05")), d("2026-01-10")));
    }
    @Test void milestonesEverySevenDays() {
        assertFalse(FinanceRules.streakMilestone(0));
        assertFalse(FinanceRules.streakMilestone(6));
        assertTrue(FinanceRules.streakMilestone(7));
        assertTrue(FinanceRules.streakMilestone(14));
    }
    @Test void monthlyKeepsAnchorAndClampsShortMonths() {
        assertEquals(d("2026-02-28"), FinanceRules.nextOccurrence("MONTHLY", d("2026-01-31"), 31));
        assertEquals(d("2026-03-31"), FinanceRules.nextOccurrence("MONTHLY", d("2026-02-28"), 31));
        assertEquals(d("2026-02-15"), FinanceRules.nextOccurrence("MONTHLY", d("2026-01-15"), 15));
    }
    @Test void weeklyAddsSevenDays() {
        assertEquals(d("2026-01-17"), FinanceRules.nextOccurrence("WEEKLY", d("2026-01-10"), 10));
    }
    @Test void budgetAndGoalBoundaries() {
        assertTrue(FinanceRules.withinBudget(new BigDecimal("100"), new BigDecimal("100")));
        assertFalse(FinanceRules.withinBudget(new BigDecimal("100.01"), new BigDecimal("100")));
        assertTrue(FinanceRules.goalReached(new BigDecimal("50"), new BigDecimal("50")));
        assertFalse(FinanceRules.goalReached(new BigDecimal("49.99"), new BigDecimal("50")));
    }

    @org.junit.jupiter.api.Test void pictureTypeComesFromItsBytes() {
        byte[] jpg = new byte[16]; jpg[0] = (byte) 0xFF; jpg[1] = (byte) 0xD8; jpg[2] = (byte) 0xFF;
        org.junit.jupiter.api.Assertions.assertEquals("image/jpeg", FinanceRules.imageMime(jpg));
        byte[] png = new byte[16]; png[0] = (byte) 0x89; png[1] = 'P'; png[2] = 'N'; png[3] = 'G';
        org.junit.jupiter.api.Assertions.assertEquals("image/png", FinanceRules.imageMime(png));
        org.junit.jupiter.api.Assertions.assertNull(FinanceRules.imageMime("<svg onload=alert(1)>".getBytes()));
        org.junit.jupiter.api.Assertions.assertNull(FinanceRules.imageMime(new byte[3]));
    }
}
