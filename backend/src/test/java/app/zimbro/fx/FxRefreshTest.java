package app.zimbro.fx;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;

class FxRefreshTest {
    static final Instant NOW = Instant.parse("2026-12-23T12:00:00Z");
    static Map<String, Instant> all(Instant at) {
        Map<String, Instant> m = new HashMap<>();
        for (String c : new String[]{"BRL", "EUR", "BTC", "ETH", "USDT", "SOL", "LTC"}) m.put(c, at);
        return m;
    }

    @Test void freshEverythingNeedsNothing() { assertFalse(FxService.needsRefresh(all(NOW.minus(Duration.ofHours(1))), NOW)); }

    @Test void missingCryptoIsRefetchedEvenWhenFiatIsFresh() {
        var m = all(NOW.minus(Duration.ofHours(1)));
        m.remove("BTC"); m.remove("USDT");
        assertTrue(FxService.needsRefresh(m, NOW));
    }

    @Test void oneStaleCodeIsEnough() {
        var m = all(NOW.minus(Duration.ofHours(1)));
        m.put("USDT", NOW.minus(Duration.ofHours(7)));
        assertTrue(FxService.needsRefresh(m, NOW));
    }
}
