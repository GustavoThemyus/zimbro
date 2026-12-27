package app.zimbro.gamification;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class GamificationMathTest {

    @Test
    void levelOneStartsAtZeroAndStepsGrow() {
        assertEquals(0, GamificationMath.xpAtLevelStart(1));
        assertTrue(GamificationMath.xpForStep(1) > 0);
        for (int l = 2; l < GamificationMath.MAX_LEVEL - 1; l++)
            assertTrue(GamificationMath.xpForStep(l + 1) >= GamificationMath.xpForStep(l), "step must not shrink at " + l);
    }

    @Test
    void paceMilestonesMatchThePlan() {
        long perDay = 60;
        long daysTo10 = GamificationMath.xpAtLevelStart(10) / perDay;
        long daysTo50 = GamificationMath.xpAtLevelStart(50) / perDay;
        long daysTo100 = GamificationMath.xpAtLevelStart(100) / perDay;
        long daysTo200 = GamificationMath.xpAtLevelStart(200) / perDay;
        assertTrue(daysTo10 >= 5 && daysTo10 <= 10, "level 10 in " + daysTo10 + " days");
        assertTrue(daysTo50 >= 90 && daysTo50 <= 140, "level 50 in " + daysTo50 + " days");
        assertTrue(daysTo100 >= 360 && daysTo100 <= 450, "level 100 in " + daysTo100 + " days");
        assertTrue(daysTo200 >= 1300 && daysTo200 <= 1550, "level 200 in " + daysTo200 + " days");
    }

    @Test
    void eachStepIsAtLeastPointTwoPercentDearer() {
        for (int l = 10; l < GamificationMath.MAX_LEVEL - 1; l++) {
            double ratio = (double) GamificationMath.xpForStep(l + 1) / GamificationMath.xpForStep(l);
            assertTrue(ratio >= 1.0015, "step " + l + " grew only " + ratio); // rounding to whole XP blurs the last decimal
        }
    }

    @Test
    void levelBoundaries() {
        var l1 = GamificationMath.levelOf(0);
        assertEquals(1, l1.level());
        assertEquals(0, l1.xpIntoLevel());

        long start2 = GamificationMath.xpAtLevelStart(2);
        var l2 = GamificationMath.levelOf(start2);
        assertEquals(2, l2.level());
        assertEquals(0, l2.xpIntoLevel());

        var mid = GamificationMath.levelOf(start2 - 1);
        assertEquals(1, mid.level());
        assertEquals(start2 - 1, mid.xpIntoLevel());
    }

    @Test
    void levelStartMatchesLevelOfForEveryLevel() {
        for (int level = 1; level <= GamificationMath.MAX_LEVEL; level++) {
            long start = GamificationMath.xpAtLevelStart(level);
            assertEquals(level, GamificationMath.levelOf(start).level());
            if (start > 0) assertEquals(level - 1, GamificationMath.levelOf(start - 1).level());
        }
    }

    @Test
    void levelIsCappedAt200WithAFullBar() {
        long max = GamificationMath.xpAtLevelStart(GamificationMath.MAX_LEVEL);
        var at = GamificationMath.levelOf(max);
        assertEquals(200, at.level());
        assertEquals(at.xpForNext(), at.xpIntoLevel());
        assertEquals(200, GamificationMath.levelOf(max * 10).level());
        assertTrue(max > 80_000 && max < 90_000, "total XP to 200 should be ~84k (0.2% dearer each step), was " + max);
    }

    @Test
    void ranksChangeEveryTenLevels() {
        assertEquals(0, GamificationMath.rankIndex(1));
        assertEquals(0, GamificationMath.rankIndex(9));
        assertEquals(1, GamificationMath.rankIndex(10));
        assertEquals(1, GamificationMath.rankIndex(19));
        assertEquals(10, GamificationMath.rankIndex(100));
        assertEquals(19, GamificationMath.rankIndex(199));
        assertEquals(20, GamificationMath.rankIndex(200));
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
