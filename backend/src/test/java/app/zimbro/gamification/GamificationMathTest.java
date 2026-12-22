package app.zimbro.gamification;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class GamificationMathTest {

    @Test
    void firstStepCosts100AndGrowsSlowly() {
        assertEquals(100, GamificationMath.xpForStep(1));
        assertEquals(115, GamificationMath.xpForStep(2));
        assertTrue(GamificationMath.xpForStep(10) < 400);
    }

    @Test
    void levelBoundaries() {
        var l1 = GamificationMath.levelOf(0);
        assertEquals(1, l1.level());
        assertEquals(0, l1.xpIntoLevel());

        var l2 = GamificationMath.levelOf(100);
        assertEquals(2, l2.level());
        assertEquals(0, l2.xpIntoLevel());

        var mid = GamificationMath.levelOf(99);
        assertEquals(1, mid.level());
        assertEquals(99, mid.xpIntoLevel());
    }

    @Test
    void levelStartMatchesLevelOf() {
        for (int level = 1; level <= 20; level++) {
            long start = GamificationMath.xpAtLevelStart(level);
            assertEquals(level, GamificationMath.levelOf(start).level());
            if (start > 0) assertEquals(level - 1, GamificationMath.levelOf(start - 1).level());
        }
    }

    @Test
    void negativeXpIsTreatedAsZero() {
        assertEquals(1, GamificationMath.levelOf(-50).level());
    }

    @Test
    void financePaysMoreThanOtherModules() {
        int finance = GamificationMath.tokensFor(Module.FINANCE, 10);
        assertEquals(25, finance);
        assertEquals(10, GamificationMath.tokensFor(Module.ROUTINE, 10));
        assertEquals(10, GamificationMath.tokensFor(Module.TRAINING, 10));
    }

    @Test
    void penaltyHasGraceThenDecaysAndRespectsCap() {
        assertEquals(0, GamificationMath.penaltyTokens(1, 2, 3, 10));
        assertEquals(0, GamificationMath.penaltyTokens(2, 2, 3, 10));
        assertEquals(3, GamificationMath.penaltyTokens(3, 2, 3, 10));
        assertEquals(3, GamificationMath.penaltyTokens(4, 2, 3, 10)); // 3*0.85 = 2.55 -> 3
        assertEquals(1, GamificationMath.penaltyTokens(60, 2, 3, 10)); // never below 1 once active
        assertEquals(5, GamificationMath.penaltyTokens(3, 2, 50, 5)); // capped
    }

    @Test
    void penaltyDisabledWhenBaseOrCapIsZero() {
        assertEquals(0, GamificationMath.penaltyTokens(10, 0, 0, 10));
        assertEquals(0, GamificationMath.penaltyTokens(10, 0, 3, 0));
    }

    @Test
    void lossNeverGoesBelowFloor() {
        assertEquals(3, GamificationMath.clampLoss(100, 0, 3));
        assertEquals(2, GamificationMath.clampLoss(12, 10, 5));
        assertEquals(0, GamificationMath.clampLoss(8, 10, 5));
        assertEquals(0, GamificationMath.clampLoss(0, 0, 5));
    }
}
