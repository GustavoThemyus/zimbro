package app.zimbro.routine;

import app.zimbro.config.ApiException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The extra fields a project gets from its work area (the onboarding list in ShopItem.AREAS): a case number for law,
 * a repository for tech, an exam date for students... Pure: checks a map of values against the area's list.
 * The frontend mirrors this table in features/routine/projectFields.ts.
 */
public final class ProjectFields {
    private ProjectFields() {}

    public enum Kind { TEXT, URL, DATE, MONEY }
    public record Field(String key, Kind kind) {}

    private static Field t(String k) { return new Field(k, Kind.TEXT); }
    private static Field u(String k) { return new Field(k, Kind.URL); }
    private static Field d(String k) { return new Field(k, Kind.DATE); }
    private static Field m(String k) { return new Field(k, Kind.MONEY); }

    static final Map<String, List<Field>> BY_AREA = Map.ofEntries(
        Map.entry("TECH", List.of(t("client"), u("repo"), t("sprint"), d("release"))),
        Map.entry("HEALTH", List.of(t("patient"), t("record"), d("nextVisit"))),
        Map.entry("LAW", List.of(t("caseNumber"), t("client"), t("court"), d("hardDeadline"))),
        Map.entry("EDUCATION", List.of(t("classGroup"), t("subject"), d("examDate"))),
        Map.entry("STUDENT", List.of(t("subject"), t("teacher"), d("examDate"))),
        Map.entry("ENGINEERING", List.of(t("client"), t("site"), t("art"), d("delivery"))),
        Map.entry("FINANCE", List.of(t("client"), t("period"), d("filingDeadline"))),
        Map.entry("BUSINESS", List.of(t("client"), m("dealValue"), d("closeDate"))),
        Map.entry("ARTS", List.of(t("client"), u("brief"), d("delivery"))),
        Map.entry("SCIENCE", List.of(t("funding"), u("data"), d("submission"))),
        Map.entry("AGRO", List.of(t("plot"), t("crop"), d("harvest"))),
        Map.entry("SECURITY", List.of(t("unit"), t("operation"), d("date"))),
        Map.entry("SERVICES", List.of(t("client"), t("address"), d("scheduled"))),
        Map.entry("COMMUNICATION", List.of(t("client"), t("channel"), d("publish"))),
        Map.entry("SPORTS", List.of(t("competition"), t("category"), d("eventDate"))),
        Map.entry("FAITH", List.of(t("community"), d("eventDate"))),
        Map.entry("OTHER", List.of()));

    public static boolean knownArea(String area) { return area != null && BY_AREA.containsKey(area); }
    public static List<Field> of(String area) { return BY_AREA.getOrDefault(area, List.of()); }

    /**
     * The values kept for a project of this area, in the area's order: blanks are dropped, text is trimmed,
     * a date must be yyyy-mm-dd, a link http(s), money a number of zero or more (kept as plain text, e.g. "1500.5").
     * A key the area doesn't have is refused, so a stale form can't sneak old fields in.
     */
    public static Map<String, String> clean(String area, Map<String, String> in) {
        Map<String, String> out = new LinkedHashMap<>();
        if (in == null || in.isEmpty()) return out;
        List<Field> fields = of(area);
        for (String k : in.keySet())
            if (fields.stream().noneMatch(f -> f.key().equals(k))) throw ApiException.badRequest("validation", "Unknown field " + k);
        for (Field f : fields) {
            String v = in.get(f.key());
            if (v == null || v.isBlank()) continue;
            v = v.trim();
            if (v.length() > 120) throw ApiException.badRequest("validation", "Field too long: " + f.key());
            switch (f.kind()) {
                case DATE -> { try { LocalDate.parse(v); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid date: " + f.key()); } }
                case URL -> { if (!v.matches("(?i)https?://\\S+")) throw ApiException.badRequest("validation", "Invalid link: " + f.key()); }
                case MONEY -> {
                    try {
                        BigDecimal n = new BigDecimal(v.replace(',', '.'));
                        if (n.signum() < 0) throw new NumberFormatException();
                        v = n.stripTrailingZeros().toPlainString();
                    } catch (NumberFormatException e) { throw ApiException.badRequest("validation", "Invalid amount: " + f.key()); }
                }
                case TEXT -> { }
            }
            out.put(f.key(), v);
        }
        return out;
    }
}
