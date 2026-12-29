package app.zimbro.routine;

import static org.junit.jupiter.api.Assertions.*;

import app.zimbro.config.ApiException;
import app.zimbro.shop.ShopItem;
import java.util.HashSet;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ProjectFieldsTest {

    @Test
    void everyWorkAreaHasItsList() {
        assertEquals(new HashSet<>(ShopItem.AREAS), ProjectFields.BY_AREA.keySet());
    }

    @Test
    void keepsTheAreaFieldsInOrderAndDropsBlanks() {
        var out = ProjectFields.clean("LAW", Map.of("hardDeadline", "2027-03-01", "caseNumber", " 0001234-56.2026.8.26.0100 ", "court", " "));
        assertEquals(java.util.List.of("caseNumber", "hardDeadline"), java.util.List.copyOf(out.keySet()));
        assertEquals("0001234-56.2026.8.26.0100", out.get("caseNumber"));
    }

    @Test
    void refusesAnotherAreasKeyAndBadValues() {
        assertThrows(ApiException.class, () -> ProjectFields.clean("LAW", Map.of("repo", "https://x.dev")));
        assertThrows(ApiException.class, () -> ProjectFields.clean("TECH", Map.of("repo", "javascript:alert(1)")));
        assertThrows(ApiException.class, () -> ProjectFields.clean("TECH", Map.of("release", "amanhã")));
        assertThrows(ApiException.class, () -> ProjectFields.clean("BUSINESS", Map.of("dealValue", "-5")));
        assertThrows(ApiException.class, () -> ProjectFields.clean("OTHER", Map.of("client", "x")));
        assertThrows(ApiException.class, () -> ProjectFields.clean("SPORTS", Map.of("competition", "x".repeat(121))));
    }

    @Test
    void moneyIsNormalised() {
        assertEquals("1500.5", ProjectFields.clean("BUSINESS", Map.of("dealValue", "1500,50")).get("dealValue"));
        assertEquals("https://github.com/x/y", ProjectFields.clean("TECH", Map.of("repo", "https://github.com/x/y")).get("repo"));
    }
}
