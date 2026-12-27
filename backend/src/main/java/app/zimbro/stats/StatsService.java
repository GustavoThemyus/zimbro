package app.zimbro.stats;

import app.zimbro.calendar.DayCalendar;
import app.zimbro.finance.FinanceService;
import app.zimbro.routine.RoutineRules;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class StatsService {
    private final JdbcTemplate jdbc;
    private final FinanceService finance;

    public StatsService(JdbcTemplate jdbc, FinanceService finance) { this.jdbc = jdbc; this.finance = finance; }

    public record WeekPoint(String weekStart, int value) {}
    public record Routine(List<WeekPoint> weeks, int[] byWeekday) {}
    public record TrainingWeek(String weekStart, int sessions, int minutes, int sets) {}
    public record Training(List<TrainingWeek> weeks, Map<String, Integer> muscles) {}
    public record Balance(int finance, int routine, int training, int closing) {}
    /** Period series: every point carries the days it covers (start..end, inclusive). */
    public record MoneyPoint(String start, String end, BigDecimal income, BigDecimal expense, BigDecimal balance) {}
    public record RoutinePoint(String start, String end, int value) {}
    public record RoutineSeries(String period, int step, List<RoutinePoint> points, int[] byWeekday) {}
    public record TrainingPoint(String start, String end, int sessions, int minutes, int sets) {}
    public record TrainingSeries(String period, int step, List<TrainingPoint> points, Map<String, Integer> muscles) {}
    public record MoneySeries(String period, int step, List<MoneyPoint> points) {}

    private LocalDate today(UUID u, Instant now) {
        var s = jdbc.queryForMap("select timezone, day_start_time from user_settings where user_id = ?", u);
        return DayCalendar.today(now, ZoneId.of((String) s.get("timezone")), ((java.sql.Time) s.get("day_start_time")).toLocalTime());
    }
    private static int clampWeeks(int w) { return Math.max(4, Math.min(52, w)); }

    public List<FinanceService.MonthPoint> finance(UUID u, int months, Instant now) { return finance.monthly(u, months, now); }

    private List<StatsRules.Habit> habits(UUID u, LocalDate from) {
        Map<UUID, Map<LocalDate, String>> logs = new HashMap<>();
        jdbc.query("select habit_id, day, status from routine_habit_logs where user_id = ? and day >= ?", rs -> {
            logs.computeIfAbsent(rs.getObject(1, UUID.class), k -> new HashMap<>()).put(rs.getDate(2).toLocalDate(), rs.getString(3));
        }, u, Date.valueOf(from));
        return jdbc.query("select id, frequency, weekdays, times_per_week, created_on from routine_habits where user_id = ? and not archived",
            (rs, i) -> new StatsRules.Habit(rs.getString(2), rs.getString(3), rs.getInt(4), rs.getDate(5).toLocalDate(),
                logs.getOrDefault(rs.getObject(1, UUID.class), Map.of())), u);
    }
    private Set<LocalDate> excused(UUID u, LocalDate from) {
        return new HashSet<>(jdbc.query("select day from routine_excused_days where user_id = ? and day >= ?", (rs, i) -> rs.getDate(1).toLocalDate(), u, Date.valueOf(from)));
    }

    public Routine routine(UUID u, int weeks, Instant now) {
        LocalDate today = today(u, now);
        LocalDate firstMon = RoutineRules.weekStart(today).minusWeeks(clampWeeks(weeks) - 1);
        var habits = habits(u, firstMon);
        var exc = excused(u, firstMon);
        List<WeekPoint> out = new ArrayList<>();
        for (LocalDate mon = firstMon; !mon.isAfter(today); mon = mon.plusWeeks(1)) {
            LocalDate end = mon.plusDays(6).isAfter(today) ? today : mon.plusDays(6);
            out.add(new WeekPoint(mon.toString(), StatsRules.pct(StatsRules.dueAndMet(habits, exc, mon, end))));
        }
        return new Routine(out, StatsRules.byWeekday(habits, exc, firstMon, today));
    }

    public Training training(UUID u, int weeks, Instant now) {
        LocalDate today = today(u, now);
        LocalDate firstMon = RoutineRules.weekStart(today).minusWeeks(clampWeeks(weeks) - 1);
        Map<LocalDate, int[]> by = new TreeMap<>();
        for (LocalDate m = firstMon; !m.isAfter(today); m = m.plusWeeks(1)) by.put(m, new int[3]);
        jdbc.query("select s.day, coalesce(s.duration_min, 0), (select count(*) from training_sets x where x.session_id = s.id) from training_sessions s where s.user_id = ? and s.day >= ?", rs -> {
            int[] v = by.get(RoutineRules.weekStart(rs.getDate(1).toLocalDate()));
            if (v == null) return;
            v[0]++; v[1] += rs.getInt(2); v[2] += rs.getInt(3);
        }, u, Date.valueOf(firstMon));
        List<TrainingWeek> out = new ArrayList<>();
        by.forEach((m, v) -> out.add(new TrainingWeek(m.toString(), v[0], v[1], v[2])));
        return new Training(out, muscles(u, today.minusDays(29)));
    }

    public MoneySeries financeSeries(UUID u, StatsRules.Period p, Instant now) {
        LocalDate today = today(u, now);
        var buckets = StatsRules.buckets(p, today);
        var flow = finance.flowSince(u, buckets.get(0).start(), now);
        BigDecimal[][] sums = new BigDecimal[buckets.size()][];
        for (int i = 0; i < sums.length; i++) sums[i] = new BigDecimal[] { BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO };
        BigDecimal after = BigDecimal.ZERO; // net change after today (future-dated entries), so the last point is today's balance
        for (var e : flow.byDay().entrySet()) {
            if (e.getKey().isAfter(today)) { after = after.add(e.getValue()[2]); continue; }
            int i = StatsRules.bucketOf(p, today, e.getKey());
            if (i < 0) continue;
            sums[i][0] = sums[i][0].add(e.getValue()[0]); sums[i][1] = sums[i][1].add(e.getValue()[1]); sums[i][2] = sums[i][2].add(e.getValue()[2]);
        }
        // walk back from today's total: a point's balance is the balance at the end of its last day
        List<MoneyPoint> out = new ArrayList<>();
        BigDecimal end = flow.total().subtract(after);
        for (int i = buckets.size() - 1; i >= 0; i--) {
            var b = buckets.get(i);
            out.add(0, new MoneyPoint(b.start().toString(), b.end().toString(), money(sums[i][0]), money(sums[i][1]), money(end)));
            end = end.subtract(sums[i][2]); // what moved the balance (a credit purchase only does once its invoice is paid)
        }
        return new MoneySeries(p.name(), p.step, out);
    }
    private static BigDecimal money(BigDecimal v) { return v.setScale(2, RoundingMode.HALF_EVEN); }

    public RoutineSeries routineSeries(UUID u, StatsRules.Period p, Instant now) {
        LocalDate today = today(u, now);
        var buckets = StatsRules.buckets(p, today);
        LocalDate from = buckets.get(0).start();
        var habits = habits(u, from);
        var exc = excused(u, from);
        List<RoutinePoint> out = new ArrayList<>();
        for (var b : buckets) out.add(new RoutinePoint(b.start().toString(), b.end().toString(), StatsRules.pct(StatsRules.dueAndMet(habits, exc, b.start(), b.end()))));
        return new RoutineSeries(p.name(), p.step, out, StatsRules.byWeekday(habits, exc, from, today));
    }

    public TrainingSeries trainingSeries(UUID u, StatsRules.Period p, Instant now) {
        LocalDate today = today(u, now);
        var buckets = StatsRules.buckets(p, today);
        LocalDate from = buckets.get(0).start();
        int[][] v = new int[buckets.size()][3];
        jdbc.query("select s.day, coalesce(s.duration_min, 0), (select count(*) from training_sets x where x.session_id = s.id) from training_sessions s where s.user_id = ? and s.day between ? and ?", rs -> {
            int i = StatsRules.bucketOf(p, today, rs.getDate(1).toLocalDate());
            if (i < 0) return;
            v[i][0]++; v[i][1] += rs.getInt(2); v[i][2] += rs.getInt(3);
        }, u, Date.valueOf(from), Date.valueOf(today));
        List<TrainingPoint> out = new ArrayList<>();
        for (int i = 0; i < buckets.size(); i++) out.add(new TrainingPoint(buckets.get(i).start().toString(), buckets.get(i).end().toString(), v[i][0], v[i][1], v[i][2]));
        return new TrainingSeries(p.name(), p.step, out, muscles(u, from));
    }

    /** Sets per muscle group in the period; exercises without muscles yet are left out. */
    protected Map<String, Integer> muscles(UUID u, LocalDate from) {
        Map<String, Double> by = new LinkedHashMap<>();
        for (String g : List.of("chest", "back", "shoulders", "arms", "core", "legs", "glutes")) by.put(g, 0.0);
        jdbc.query("""
            select e.id, e.name, e.muscles, e.muscles_source, count(*) from training_sets st
            join training_sessions se on se.id = st.session_id join training_exercises e on e.id = st.exercise_id
            where se.user_id = ? and se.day >= ? group by e.id, e.name, e.muscles, e.muscles_source""", rs -> {
            var ex = app.zimbro.training.TrainingService.exercise(rs);
            int sets = rs.getInt(5);
            // a set counts whole for each group it mainly works, half for groups it helps; a group counts once per set
            Map<String, Double> w = new HashMap<>();
            for (String m : ex.secondary()) w.merge(app.zimbro.training.ExerciseMuscles.GROUP.get(m), 0.5, Math::max);
            for (String m : ex.primary()) w.merge(app.zimbro.training.ExerciseMuscles.GROUP.get(m), 1.0, Math::max);
            w.forEach((g, f) -> by.merge(g, f * sets, Double::sum));
        }, u, Date.valueOf(from));
        if (by.values().stream().allMatch((v) -> v == 0)) return Map.of();
        Map<String, Integer> out = new LinkedHashMap<>();
        by.forEach((g, v) -> out.put(g, (int) Math.round(v)));
        return out;
    }

    public Balance balance(UUID u, Instant now) {
        LocalDate today = today(u, now), from = today.minusDays(29);
        Integer finDays = jdbc.queryForObject("select count(distinct occurred_on) from finance_transactions where user_id = ? and kind <> 'TRANSFER' and coalesce(installment_no, 1) = 1 and occurred_on between ? and ?", Integer.class, u, Date.valueOf(from), Date.valueOf(today));
        int routine = StatsRules.pct(StatsRules.dueAndMet(habits(u, from), excused(u, from), from, today));
        Integer sessions = jdbc.queryForObject("select count(*) from training_sessions where user_id = ? and day between ? and ?", Integer.class, u, Date.valueOf(from), Date.valueOf(today));
        Integer goal = jdbc.query("select weekly_goal from training_settings where user_id = ?", (rs, i) -> rs.getInt(1), u).stream().findFirst().orElse(3);
        Integer closed = jdbc.queryForObject("select count(*) from daily_closings where user_id = ? and day between ? and ?", Integer.class, u, Date.valueOf(from), Date.valueOf(today));
        return new Balance(StatsRules.score(finDays == null ? 0 : finDays, 20), routine,
            StatsRules.score(sessions == null ? 0 : sessions, goal * 30.0 / 7), StatsRules.score(closed == null ? 0 : closed, 30));
    }
}
