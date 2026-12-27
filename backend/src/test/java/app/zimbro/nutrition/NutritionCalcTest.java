package app.zimbro.nutrition;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class NutritionCalcTest {
    @Test void maleKeepingWeight() {
        // 10·80 + 6.25·180 − 5·30 + 5 = 1780; × 1.55 = 2759
        var t = NutritionCalc.target("M", 30, 180, 80, "MODERATE", "KEEP");
        assertEquals(1780, t.bmr());
        assertEquals(2759, t.tdee());
        assertEquals(2759, t.kcal());
        assertEquals(144, t.proteinG());
        assertEquals(77, t.fatG());
        assertEquals(373, t.carbsG());
    }

    @Test void losingNeverGoesBelowTheFloor() {
        // 10·60 + 6.25·165 − 5·25 − 161 = 1345.25; × 1.2 − 500 = 1114 → floor 1200
        var t = NutritionCalc.target("F", 25, 165, 60, "SEDENTARY", "LOSE");
        assertEquals(1345, t.bmr());
        assertEquals(1200, t.kcal());
        assertEquals(120, t.proteinG());
        assertEquals(33, t.fatG());
        assertEquals(106, t.carbsG());
    }

    @Test void gainingAddsAndFactorsAreOrdered() {
        var keep = NutritionCalc.target("F", 40, 170, 70, "ACTIVE", "KEEP");
        var gain = NutritionCalc.target("F", 40, 170, 70, "ACTIVE", "GAIN");
        assertEquals(keep.kcal() + 300, gain.kcal());
        assertTrue(NutritionCalc.factor("SEDENTARY") < NutritionCalc.factor("LIGHT") && NutritionCalc.factor("ACTIVE") < NutritionCalc.factor("VERY_ACTIVE"));
        assertThrows(IllegalArgumentException.class, () -> NutritionCalc.factor("COUCH"));
    }
}
