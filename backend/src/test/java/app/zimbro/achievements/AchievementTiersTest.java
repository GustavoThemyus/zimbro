package app.zimbro.achievements;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class AchievementTiersTest {
    @Test void threeTiersAreBronzeSilverGold() {
        Achievement a = Achievement.HABITS_DONE;
        assertEquals(3, a.tiers());
        assertEquals(1, a.medal(1));
        assertEquals(3, a.medal(3));
        assertEquals(2, a.tierFor(100));
    }

    @Test void everyCatalogueEntryHasOneToThreeRisingThresholds() {
        for (Achievement a : Achievement.values()) {
            assertTrue(a.tiers() >= 1 && a.tiers() <= 3, a.name());
            for (int t = 2; t <= a.tiers(); t++) assertTrue(a.threshold(t) > a.threshold(t - 1), a.name());
            assertEquals(3, a.medal(a.tiers()), "the last tier is gold: " + a.name());
        }
    }
}
