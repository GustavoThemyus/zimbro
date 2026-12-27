package app.zimbro.goals;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class GoalRulesTest {
    @Test void stepsProgressAndReach() {
        assertEquals(0, GoalRules.progress("STEPS", 0, 0, null, null));
        assertEquals(0.6, GoalRules.progress("STEPS", 3, 5, null, null), 1e-9);
        assertFalse(GoalRules.reached("STEPS", 0, 0, null, null), "no steps yet is not reached");
        assertFalse(GoalRules.reached("STEPS", 4, 5, null, null));
        assertTrue(GoalRules.reached("STEPS", 5, 5, null, null));
    }

    @Test void numberProgressCapsAndReach() {
        BigDecimal t = new BigDecimal("24");
        assertEquals(7 / 24.0, GoalRules.progress("NUMBER", 0, 0, new BigDecimal("7"), t), 1e-6);
        assertEquals(1, GoalRules.progress("NUMBER", 0, 0, new BigDecimal("30"), t));
        assertFalse(GoalRules.reached("NUMBER", 0, 0, new BigDecimal("23.99"), t));
        assertTrue(GoalRules.reached("NUMBER", 0, 0, new BigDecimal("24"), t));
        assertFalse(GoalRules.reached("NUMBER", 0, 0, BigDecimal.TEN, BigDecimal.ZERO));
    }

    @Test void numbersTheUserTypes() {
        assertTrue(GoalRules.validNumber(new BigDecimal("12.50")));
        assertTrue(GoalRules.validNumber(BigDecimal.ZERO));
        assertFalse(GoalRules.validNumber(new BigDecimal("-1")));
        assertFalse(GoalRules.validNumber(new BigDecimal("1.001")));
        assertFalse(GoalRules.validNumber(new BigDecimal("1000000000")));
        assertFalse(GoalRules.validNumber(null));
    }

    @org.junit.jupiter.api.Test
    void overshootIsProportionalAndCapped() {
        var t = new java.math.BigDecimal("10");
        org.junit.jupiter.api.Assertions.assertArrayEquals(new int[] {0, 0}, OvershootBonus.due(new java.math.BigDecimal("10"), t, 15, 50));
        org.junit.jupiter.api.Assertions.assertArrayEquals(new int[] {3, 10}, OvershootBonus.due(new java.math.BigDecimal("12"), t, 15, 50));
        org.junit.jupiter.api.Assertions.assertArrayEquals(new int[] {15, 50}, OvershootBonus.due(new java.math.BigDecimal("99"), t, 15, 50));
        var today = java.time.LocalDate.of(2026, 12, 26);
        org.junit.jupiter.api.Assertions.assertTrue(OvershootBonus.open(today, today));
        org.junit.jupiter.api.Assertions.assertFalse(OvershootBonus.open(today.minusDays(1), today));
        org.junit.jupiter.api.Assertions.assertFalse(OvershootBonus.open(null, today));
    }
}
