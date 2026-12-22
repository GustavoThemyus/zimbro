package app.zimbro.fx;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.Map;

/** Conversion through a USD pivot. Rates are "USD per 1 unit of currency". */
public final class FxMath {
    private FxMath() {}

    public static BigDecimal convert(BigDecimal amount, String from, String to, Map<String, BigDecimal> usdPerUnit) {
        if (from.equals(to)) return amount;
        BigDecimal f = usdPerUnit.get(from), t = usdPerUnit.get(to);
        if (f == null || t == null || t.signum() == 0) throw new IllegalArgumentException("No rate for " + from + "->" + to);
        return amount.multiply(f).divide(t, MathContext.DECIMAL64);
    }

    /** Frankfurter gives "units per 1 USD"; invert to USD per unit. */
    public static BigDecimal invert(BigDecimal unitsPerUsd) {
        return BigDecimal.ONE.divide(unitsPerUsd, 12, RoundingMode.HALF_EVEN);
    }
}
