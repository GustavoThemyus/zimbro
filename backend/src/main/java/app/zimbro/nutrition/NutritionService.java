package app.zimbro.nutrition;

import app.zimbro.calendar.DayCalendar;
import app.zimbro.config.ApiException;
import app.zimbro.settings.UserSettings;
import app.zimbro.settings.UserSettingsRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Body profile, the daily target it gives, and the food logged per day. */
@Service
public class NutritionService {
    public static final Set<String> MEALS = Set.of("BREAKFAST", "LUNCH", "SNACK", "DINNER");
    static final Set<String> ACTIVITIES = Set.of("SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE");
    static final Set<String> GOALS = Set.of("LOSE", "KEEP", "GAIN");
    private final JdbcTemplate jdbc;
    private final UserSettingsRepository settings;

    public NutritionService(JdbcTemplate jdbc, UserSettingsRepository settings) { this.jdbc = jdbc; this.settings = settings; }

    public record Profile(String sex, String birthDate, int heightCm, BigDecimal weightKg, String activity, String goal, int age) {}
    public record ProfileIn(String sex, String birthDate, Integer heightCm, BigDecimal weightKg, String activity, String goal) {}
    public record Entry(UUID id, String meal, String name, String qty, int kcal, BigDecimal protein, BigDecimal carbs, BigDecimal fat) {}
    public record EntryIn(String meal, String name, String qty, Integer kcal, BigDecimal protein, BigDecimal carbs, BigDecimal fat) {}
    public record Totals(int kcal, BigDecimal protein, BigDecimal carbs, BigDecimal fat) {}
    public record Day(String day, String today, Profile profile, NutritionCalc.Target target, Totals totals, List<Entry> entries) {}

    public LocalDate today(UUID userId, Instant now) {
        UserSettings u = settings.findById(userId).orElseThrow(() -> ApiException.notFound("no_settings", "No settings"));
        return DayCalendar.today(now, ZoneId.of(u.getTimezone()), u.getDayStartTime());
    }

    private Profile profile(UUID userId, LocalDate today) {
        return jdbc.query("select sex, birth_date, height_cm, weight_kg, activity, goal from body_profile where user_id = ?", (rs, i) -> {
            LocalDate birth = rs.getDate(2).toLocalDate();
            return new Profile(rs.getString(1), birth.toString(), rs.getInt(3), rs.getBigDecimal(4), rs.getString(5), rs.getString(6), Period.between(birth, today).getYears());
        }, userId).stream().findFirst().orElse(null);
    }

    private static NutritionCalc.Target target(Profile p) {
        return p == null ? null : NutritionCalc.target(p.sex(), p.age(), p.heightCm(), p.weightKg().doubleValue(), p.activity(), p.goal());
    }

    @Transactional(readOnly = true)
    public Profile getProfile(UUID userId, Instant now) { return profile(userId, today(userId, now)); }

    @Transactional
    public Day saveProfile(UUID userId, ProfileIn in, Instant now) {
        LocalDate today = today(userId, now);
        if (in == null || !"M".equals(in.sex()) && !"F".equals(in.sex())) throw bad("sex");
        LocalDate birth;
        try { birth = LocalDate.parse(in.birthDate()); } catch (Exception e) { throw bad("birthDate"); }
        int age = Period.between(birth, today).getYears();
        if (age < 14 || age > 100) throw bad("birthDate");
        if (in.heightCm() == null || in.heightCm() < 100 || in.heightCm() > 250) throw bad("heightCm");
        if (in.weightKg() == null || in.weightKg().compareTo(BigDecimal.valueOf(30)) < 0 || in.weightKg().compareTo(BigDecimal.valueOf(300)) > 0) throw bad("weightKg");
        if (!ACTIVITIES.contains(in.activity())) throw bad("activity");
        if (!GOALS.contains(in.goal())) throw bad("goal");
        BigDecimal kg = in.weightKg().setScale(1, RoundingMode.HALF_EVEN);
        jdbc.update("""
            insert into body_profile (user_id, sex, birth_date, height_cm, weight_kg, activity, goal, updated_at) values (?,?,?,?,?,?,?, now())
            on conflict (user_id) do update set sex = excluded.sex, birth_date = excluded.birth_date, height_cm = excluded.height_cm,
              weight_kg = excluded.weight_kg, activity = excluded.activity, goal = excluded.goal, updated_at = now()""",
            userId, in.sex(), Date.valueOf(birth), in.heightCm(), kg, in.activity(), in.goal());
        // one weight per day, so the history can show how it moved
        jdbc.update("insert into weight_log (user_id, day, kg) values (?,?,?) on conflict (user_id, day) do update set kg = excluded.kg", userId, Date.valueOf(today), kg);
        return day(userId, today, today);
    }

    @Transactional(readOnly = true)
    public Day day(UUID userId, String dayParam, Instant now) {
        LocalDate today = today(userId, now);
        return day(userId, parseDay(dayParam, today), today);
    }

    private Day day(UUID userId, LocalDate day, LocalDate today) {
        List<Entry> entries = jdbc.query("select id, meal, name, qty, kcal, protein_g, carbs_g, fat_g from food_entries where user_id = ? and day = ? order by created_at",
            (rs, i) -> new Entry((UUID) rs.getObject(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getInt(5), rs.getBigDecimal(6), rs.getBigDecimal(7), rs.getBigDecimal(8)),
            userId, Date.valueOf(day));
        Totals t = new Totals(entries.stream().mapToInt(Entry::kcal).sum(),
            entries.stream().map(Entry::protein).reduce(BigDecimal.ZERO, BigDecimal::add),
            entries.stream().map(Entry::carbs).reduce(BigDecimal.ZERO, BigDecimal::add),
            entries.stream().map(Entry::fat).reduce(BigDecimal.ZERO, BigDecimal::add));
        Profile p = profile(userId, today);
        return new Day(day.toString(), today.toString(), p, target(p), t, entries);
    }

    @Transactional
    public Day add(UUID userId, String dayParam, List<EntryIn> items, Instant now) {
        LocalDate today = today(userId, now);
        LocalDate day = parseDay(dayParam, today);
        if (items == null || items.isEmpty() || items.size() > 20) throw bad("items");
        for (EntryIn in : items) {
            Entry e = valid(in);
            jdbc.update("insert into food_entries (id, user_id, day, meal, name, qty, kcal, protein_g, carbs_g, fat_g) values (?,?,?,?,?,?,?,?,?,?)",
                UUID.randomUUID(), userId, Date.valueOf(day), e.meal(), e.name(), e.qty(), e.kcal(), e.protein(), e.carbs(), e.fat());
        }
        return day(userId, day, today);
    }

    @Transactional
    public Day update(UUID userId, UUID id, EntryIn in, Instant now) {
        Entry e = valid(in);
        List<LocalDate> d = jdbc.query("update food_entries set meal = ?, name = ?, qty = ?, kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ? where id = ? and user_id = ? returning day",
            (rs, i) -> rs.getDate(1).toLocalDate(), e.meal(), e.name(), e.qty(), e.kcal(), e.protein(), e.carbs(), e.fat(), id, userId);
        if (d.isEmpty()) throw ApiException.notFound("food", "Entry not found");
        return day(userId, d.get(0), today(userId, now));
    }

    @Transactional
    public Day remove(UUID userId, UUID id, Instant now) {
        List<LocalDate> d = jdbc.query("delete from food_entries where id = ? and user_id = ? returning day", (rs, i) -> rs.getDate(1).toLocalDate(), id, userId);
        if (d.isEmpty()) throw ApiException.notFound("food", "Entry not found");
        return day(userId, d.get(0), today(userId, now));
    }

    /** Today by default; any past day up to a year back; never the future. */
    private static LocalDate parseDay(String v, LocalDate today) {
        if (v == null || v.isBlank()) return today;
        LocalDate d;
        try { d = LocalDate.parse(v); } catch (Exception e) { throw bad("day"); }
        if (d.isAfter(today) || d.isBefore(today.minusDays(366))) throw bad("day");
        return d;
    }

    static Entry valid(EntryIn in) {
        if (in == null) throw bad("item");
        String meal = in.meal() == null ? "SNACK" : in.meal();
        if (!MEALS.contains(meal)) throw bad("meal");
        String name = in.name() == null ? "" : in.name().strip();
        if (name.isEmpty() || name.length() > 80) throw bad("name");
        String qty = in.qty() == null ? "" : in.qty().strip();
        if (qty.length() > 40) throw bad("qty");
        if (in.kcal() == null || in.kcal() < 0 || in.kcal() > 5000) throw bad("kcal");
        return new Entry(null, meal, name, qty, in.kcal(), grams(in.protein()), grams(in.carbs()), grams(in.fat()));
    }

    static BigDecimal grams(BigDecimal g) {
        if (g == null) return BigDecimal.ZERO.setScale(1);
        if (g.signum() < 0 || g.compareTo(BigDecimal.valueOf(1000)) > 0) throw bad("macros");
        return g.setScale(1, RoundingMode.HALF_EVEN);
    }

    private static ApiException bad(String field) { return ApiException.badRequest("validation", "Invalid " + field); }
}
