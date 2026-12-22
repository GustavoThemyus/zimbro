package app.zimbro;

import static org.junit.jupiter.api.Assertions.*;

import app.zimbro.closing.ClosingRules;
import app.zimbro.config.ApiException;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

class ClosingRulesTest {
    @Test void yesNoPositive() {
        assertTrue(ClosingRules.isPositive("YES", null, List.of(), "yes"));
        assertFalse(ClosingRules.isPositive("YES", null, List.of(), "no"));
        assertTrue(ClosingRules.isPositive("NO", null, List.of(), "no"));
    }
    @Test void skippedIsNeverPositive() {
        assertFalse(ClosingRules.isPositive("YES", null, List.of(), ""));
        assertEquals("", ClosingRules.normalize("SCALE", List.of(), "  "));
    }
    @Test void thresholdAndChoices() {
        assertTrue(ClosingRules.isPositive("GTE", new BigDecimal("4"), List.of(), "4"));
        assertFalse(ClosingRules.isPositive("GTE", new BigDecimal("4"), List.of(), "3"));
        assertTrue(ClosingRules.isPositive("GTE", new BigDecimal("0.01"), List.of(), "12.5"));
        assertTrue(ClosingRules.isPositive("IN", null, List.of("Bom"), "Bom"));
        assertFalse(ClosingRules.isPositive("NONE", null, List.of(), "yes"));
    }
    @Test void answerValidation() {
        assertEquals("3", ClosingRules.normalize("SCALE", List.of(), "3"));
        assertThrows(ApiException.class, () -> ClosingRules.normalize("SCALE", List.of(), "6"));
        assertThrows(ApiException.class, () -> ClosingRules.normalize("YESNO", List.of(), "talvez"));
        assertThrows(ApiException.class, () -> ClosingRules.normalize("CHOICE", List.of("a", "b"), "c"));
        assertEquals("12.5", ClosingRules.normalize("NUMBER", List.of(), "12.50"));
    }
    @Test void definitionValidation() {
        assertThrows(ApiException.class, () -> ClosingRules.validateDefinition("TEXT", "YES", null, List.of(), List.of()));
        assertThrows(ApiException.class, () -> ClosingRules.validateDefinition("SCALE", "GTE", null, List.of(), List.of()));
        assertDoesNotThrow(() -> ClosingRules.validateDefinition("CHOICE", "IN", null, List.of("a", "b"), List.of("a")));
    }
    @Test void rewardsAreGentleAndCapped() {
        assertEquals(3, ClosingRules.tokensFor(3));
        assertEquals(5, ClosingRules.tokensFor(9));
        assertEquals(40, ClosingRules.xpFor(9));
    }
}
