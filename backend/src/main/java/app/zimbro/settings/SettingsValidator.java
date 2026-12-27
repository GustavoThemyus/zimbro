package app.zimbro.settings;

import app.zimbro.config.ApiException;
import java.time.DateTimeException;
import java.time.ZoneId;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Pure validation, kept out of the controller so it is unit-testable. */
public final class SettingsValidator {
    public static final Set<String> THEMES = Set.of("light", "dark", "system");
    public static final Set<String> ACCENTS = Set.of("orange", "green", "amber", "clay");
    public static final Set<String> APP_ICONS = Set.of("light", "dark");
    public static final Set<String> LANGUAGES = Set.of("pt-BR", "en");
    public static final Set<String> CURRENCIES = Set.of("BRL", "USD", "EUR", "BTC", "ETH", "USDT", "SOL", "LTC");

    private SettingsValidator() {}

    public static void theme(String v) { require(THEMES.contains(v), "theme"); }
    public static void accent(String v) { require(ACCENTS.contains(v), "accent"); }
    /** Three accents by area: all three free and different, or the second and third both off. */
    public static void accentMix(String main, String a2, String a3) {
        if (a2 == null && a3 == null) return;
        require(a2 != null && a3 != null && ACCENTS.contains(main) && ACCENTS.contains(a2) && ACCENTS.contains(a3)
                && new java.util.HashSet<>(List.of(main, a2, a3)).size() == 3, "accentMix");
    }
    public static void appIcon(String v) { require(APP_ICONS.contains(v), "appIcon"); }
    public static void language(String v) { require(LANGUAGES.contains(v), "language"); }

    public static void timezone(String v) {
        try { ZoneId.of(v); } catch (DateTimeException | NullPointerException e) { throw ApiException.badRequest("validation", "Invalid timezone"); }
    }

    /** Returns a normalised CSV: known codes only, de-duplicated, primary always included first. */
    public static String visibleCurrencies(List<String> codes, String primary) {
        require(primary != null && CURRENCIES.contains(primary), "primaryCurrency");
        Set<String> out = new LinkedHashSet<>();
        out.add(primary);
        for (String c : codes == null ? List.<String>of() : codes) {
            require(c != null && CURRENCIES.contains(c), "visibleCurrencies");
            out.add(c);
        }
        return out.stream().collect(Collectors.joining(","));
    }

    private static void require(boolean ok, String field) {
        if (!ok) throw ApiException.badRequest("validation", "Invalid field: " + field);
    }
}
