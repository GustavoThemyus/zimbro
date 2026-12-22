package app.zimbro.fx;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class FxService {
    private static final Logger log = LoggerFactory.getLogger(FxService.class);
    static final Duration STALE_AFTER = Duration.ofHours(6);
    private static final Map<String, String> FIAT = Map.of("BRL", "BRL", "EUR", "EUR");
    /** code -> coingecko id */
    private static final Map<String, String> CRYPTO = Map.of(
            "BTC", "bitcoin", "ETH", "ethereum", "USDT", "tether", "SOL", "solana", "LTC", "litecoin");

    private final FxRateRepository repo;
    private final RestClient http;

    public FxService(FxRateRepository repo) {
        this.repo = repo;
        var f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(5000);
        f.setReadTimeout(8000);
        this.http = RestClient.builder().requestFactory(f).build();
    }

    public record RateDto(String code, String kind, BigDecimal usdPerUnit, Instant fetchedAt) {}
    public record Rates(boolean stale, List<RateDto> rates) {}

    /** Returns cached rates; refreshes first if older than 6h. Falls back to last known rates on failure. */
    public Rates rates() {
        List<FxRate> all = repo.findAll();
        Instant newest = all.stream().map(FxRate::getFetchedAt).max(Instant::compareTo).orElse(Instant.EPOCH);
        boolean old = Duration.between(newest, Instant.now()).compareTo(STALE_AFTER) > 0;
        if (old || all.isEmpty()) {
            try { refresh(); all = repo.findAll(); } catch (Exception e) { log.warn("FX refresh failed: {}", e.toString()); }
        }
        boolean stale = all.isEmpty() || Duration.between(
                all.stream().map(FxRate::getFetchedAt).max(Instant::compareTo).orElse(Instant.EPOCH), Instant.now())
                .compareTo(STALE_AFTER) > 0;
        var out = new java.util.ArrayList<>(all.stream().map(r -> new RateDto(r.getCode(), r.getKind(), r.getUsdPerUnit(), r.getFetchedAt())).toList());
        if (out.stream().noneMatch(r -> r.code().equals("USD"))) out.add(new RateDto("USD", "fiat", BigDecimal.ONE, Instant.now()));
        return new Rates(stale, out);
    }

    public synchronized void refresh() {
        Instant now = Instant.now();
        Map<String, BigDecimal> fresh = new HashMap<>();
        fresh.put("USD", BigDecimal.ONE);

        try {
            Map<?, ?> fiat = http.get().uri("https://api.frankfurter.dev/v1/latest?base=USD&symbols=" + String.join(",", FIAT.keySet()))
                    .retrieve().body(Map.class);
            Map<?, ?> r = (Map<?, ?>) fiat.get("rates");
            for (String code : FIAT.keySet()) {
                Object v = r.get(code);
                if (v != null) fresh.put(code, FxMath.invert(new BigDecimal(v.toString())));
            }
        } catch (Exception e) { log.warn("Fiat rates unavailable: {}", e.toString()); }

        try {
            Map<?, ?> crypto = http.get().uri("https://api.coingecko.com/api/v3/simple/price?vs_currencies=usd&ids=" + String.join(",", CRYPTO.values()))
                    .retrieve().body(Map.class);
            CRYPTO.forEach((code, id) -> {
                Object entry = crypto.get(id);
                if (entry instanceof Map<?, ?> m && m.get("usd") != null) fresh.put(code, new BigDecimal(m.get("usd").toString()));
            });
        } catch (Exception e) { log.warn("Crypto rates unavailable: {}", e.toString()); }

        fresh.forEach((code, rate) -> {
            String kind = CRYPTO.containsKey(code) ? "crypto" : "fiat";
            repo.findById(code).ifPresentOrElse(x -> x.update(rate, now), () -> repo.save(new FxRate(code, kind, rate, now)));
        });
    }
}
