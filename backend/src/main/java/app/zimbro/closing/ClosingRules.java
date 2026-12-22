package app.zimbro.closing;

import app.zimbro.config.ApiException;
import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;

/** Pure rules: validating a question definition, validating an answer and deciding if it signals a positive habit. */
public final class ClosingRules {
    private ClosingRules() {}

    public static final List<String> TYPES = List.of("YESNO", "SCALE", "NUMBER", "TEXT", "CHOICE");
    public static final List<String> RULES = List.of("NONE", "YES", "NO", "GTE", "IN");
    public static final int MAX_CHOICES = 8;

    public static List<String> lines(String s) {
        return s == null || s.isBlank() ? List.of() : Arrays.stream(s.split("\n")).map(String::trim).filter(x -> !x.isEmpty()).toList();
    }

    /** Which positive rules make sense for each question type. */
    public static void validateDefinition(String type, String rule, BigDecimal threshold, List<String> choices, List<String> positive) {
        if (!TYPES.contains(type)) throw ApiException.badRequest("validation", "Invalid type");
        if (!RULES.contains(rule)) throw ApiException.badRequest("validation", "Invalid rule");
        boolean ok = switch (rule) {
            case "NONE" -> true;
            case "YES", "NO" -> type.equals("YESNO");
            case "GTE" -> (type.equals("SCALE") || type.equals("NUMBER")) && threshold != null;
            case "IN" -> type.equals("CHOICE") && !positive.isEmpty() && choices.containsAll(positive);
            default -> false;
        };
        if (!ok) throw ApiException.badRequest("validation", "Rule does not fit the question type");
        if (type.equals("CHOICE") && (choices.size() < 2 || choices.size() > MAX_CHOICES))
            throw ApiException.badRequest("validation", "Choice questions need 2 to " + MAX_CHOICES + " options");
    }

    /** Returns the normalised value, or throws. Blank means "skipped" and is returned as "". */
    public static String normalize(String type, List<String> choices, String raw) {
        String v = raw == null ? "" : raw.trim();
        if (v.isEmpty()) return "";
        switch (type) {
            case "YESNO" -> { if (!v.equals("yes") && !v.equals("no")) throw bad(); }
            case "SCALE" -> { try { int n = Integer.parseInt(v); if (n < 1 || n > 5) throw bad(); v = String.valueOf(n); } catch (NumberFormatException e) { throw bad(); } }
            case "NUMBER" -> { try { v = new BigDecimal(v).stripTrailingZeros().toPlainString(); } catch (NumberFormatException e) { throw bad(); } if (v.length() > 20) throw bad(); }
            case "CHOICE" -> { if (!choices.contains(v)) throw bad(); }
            case "TEXT" -> { if (v.length() > 500) throw bad(); }
            default -> throw bad();
        }
        return v;
    }

    public static boolean isPositive(String rule, BigDecimal threshold, List<String> positive, String value) {
        if (value.isEmpty()) return false;
        return switch (rule) {
            case "YES" -> value.equals("yes");
            case "NO" -> value.equals("no");
            case "GTE" -> threshold != null && new BigDecimal(value).compareTo(threshold) >= 0;
            case "IN" -> positive.contains(value);
            default -> false;
        };
    }

    private static ApiException bad() { return ApiException.badRequest("validation", "Invalid answer"); }

    /** Gentle: 1 token and 8 XP per positive habit, at most 5 per topic per day. */
    public static int tokensFor(int positives) { return Math.min(positives, 5); }
    public static int xpFor(int positives) { return Math.min(positives, 5) * 8; }
}
