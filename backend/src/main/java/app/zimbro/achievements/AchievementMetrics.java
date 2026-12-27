package app.zimbro.achievements;

import app.zimbro.calendar.DayCalendar;
import app.zimbro.gamification.GamificationMath;
import app.zimbro.gamification.GamificationProfile;
import app.zimbro.routine.RoutineRules;
import java.sql.Date;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Reads every metric the catalogue needs, in a handful of queries per module. */
@Component
public class AchievementMetrics {
    private final JdbcTemplate jdbc;

    public AchievementMetrics(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private long n(String sql, Object... args) {
        Long v = jdbc.queryForObject(sql, Long.class, args);
        return v == null ? 0 : v;
    }
    private List<LocalDate> days(String sql, Object... args) {
        return jdbc.query(sql, (rs, i) -> rs.getDate(1).toLocalDate(), args);
    }

    public Map<String, Long> read(UUID u, GamificationProfile p) {
        Map<String, Long> m = new HashMap<>();
        var s = jdbc.queryForMap("select timezone, day_start_time, primary_currency from user_settings where user_id = ?", u);
        LocalDate today = DayCalendar.today(Instant.now(), ZoneId.of((String) s.get("timezone")), ((java.sql.Time) s.get("day_start_time")).toLocalTime());
        String primary = (String) s.get("primary_currency");
        routine(u, today, m);
        finance(u, today, primary, m);
        training(u, m);
        closing(u, m);
        general(u, p, m);
        return m;
    }

    private record H(UUID id, String frequency, String weekdays, LocalDate createdOn, boolean archived) {}

    private void routine(UUID u, LocalDate today, Map<String, Long> m) {
        m.put("habit_done", n("select count(*) from routine_habit_logs where user_id = ? and status = 'DONE'", u));
        m.put("tasks_done", n("select count(*) from routine_tasks where user_id = ? and done_on is not null", u));
        m.put("tasks_on_time", n("select count(*) from routine_tasks where user_id = ? and done_on is not null and due_on is not null and done_on <= due_on", u));
        m.put("habit_max_done", n("select coalesce(max(c), 0) from (select count(*) c from routine_habit_logs where user_id = ? and status = 'DONE' group by habit_id) x", u));
        m.put("habits_same_day", n("select coalesce(max(c), 0) from (select count(distinct habit_id) c from routine_habit_logs where user_id = ? and status = 'DONE' group by day) x", u));

        List<H> habits = jdbc.query("select id, frequency, weekdays, created_on, archived from routine_habits where user_id = ?",
                (rs, i) -> new H(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getDate(4).toLocalDate(), rs.getBoolean(5)), u);
        Map<UUID, Map<LocalDate, String>> logs = new HashMap<>();
        jdbc.query("select habit_id, day, status from routine_habit_logs where user_id = ?", rs -> {
            logs.computeIfAbsent(rs.getObject(1, UUID.class), k -> new HashMap<>()).put(rs.getDate(2).toLocalDate(), rs.getString(3));
        }, u);
        Set<LocalDate> excused = new HashSet<>(days("select day from routine_excused_days where user_id = ?", u));

        // longest streak of one habit: DONE or wildcard keeps it, unscheduled days are skipped
        int bestStreak = 0;
        for (H h : habits) {
            Map<LocalDate, String> l = logs.getOrDefault(h.id(), Map.of());
            if (l.isEmpty()) continue;
            Set<LocalDate> hits = new HashSet<>(l.keySet());
            hits.addAll(excused);
            boolean timesPerWeek = !"DAILY".equals(h.frequency()) && !"WEEKDAYS".equals(h.frequency());
            int run = timesPerWeek ? AchievementRules.longestRun(l.keySet().stream().filter(d -> RoutineRules.DONE.equals(l.get(d))).toList())
                    : AchievementRules.longestRun(hits.stream().filter(d -> !d.isBefore(h.createdOn())).toList(),
                        d -> RoutineRules.scheduled(h.frequency(), h.weekdays(), d));
            bestStreak = Math.max(bestStreak, run);
        }
        m.put("habit_streak_best", (long) bestStreak);

        // a full day: every daily/weekday habit scheduled that day was done (or used a wildcard)
        Set<LocalDate> active = new TreeSet<>();
        logs.values().forEach(l -> active.addAll(l.keySet()));
        Set<LocalDate> full = new HashSet<>();
        for (LocalDate d : active) {
            if (!d.isBefore(today)) continue;
            boolean any = false, all = true;
            for (H h : habits) {
                if (h.createdOn().isAfter(d) || !("DAILY".equals(h.frequency()) || "WEEKDAYS".equals(h.frequency()))) continue;
                if (!RoutineRules.scheduled(h.frequency(), h.weekdays(), d)) continue;
                any = true;
                String st = logs.getOrDefault(h.id(), Map.of()).get(d);
                if (!(RoutineRules.DONE.equals(st) || RoutineRules.SKIP.equals(st))) { all = false; break; }
            }
            if (any && all) full.add(d);
        }
        m.put("full_days", (long) full.size());
        m.put("full_weeks", (long) AchievementRules.fullWeeks(full, active, today));

        Set<YearMonth> activeMonths = new HashSet<>(), excusedMonths = new HashSet<>();
        logs.values().forEach(l -> l.forEach((d, st) -> {
            if (RoutineRules.DONE.equals(st)) activeMonths.add(YearMonth.from(d));
            if (RoutineRules.SKIP.equals(st)) excusedMonths.add(YearMonth.from(d));
        }));
        excused.forEach(d -> excusedMonths.add(YearMonth.from(d)));
        m.put("months_no_wildcard", (long) AchievementRules.cleanMonths(activeMonths, excusedMonths, today));
    }

    private void finance(UUID u, LocalDate today, String primary, Map<String, Long> m) {
        m.put("tx_count", n("select count(*) from finance_transactions where user_id = ?", u));
        m.put("tx_streak_best", (long) AchievementRules.longestRun(days("select distinct occurred_on from finance_transactions where user_id = ?", u)));
        m.put("goals_done", n("select count(*) from finance_goals where user_id = ? and completed_on is not null", u));
        m.put("contributions", n("select count(*) from finance_goal_contributions where user_id = ?", u));
        m.put("imported", n("select count(*) from finance_transactions where user_id = ? and import_hash is not null", u));
        m.put("limited_categories", n("select count(*) from finance_categories where user_id = ? and monthly_limit is not null and not archived", u));
        Date firstOfMonth = Date.valueOf(today.withDayOfMonth(1));
        // months in the primary currency where income beat expenses (ended months only)
        m.put("blue_months", n("""
                select count(*) from (
                  select date_trunc('month', t.occurred_on) mo,
                         sum(case when t.kind = 'INCOME' then t.amount else 0 end) inc,
                         sum(case when t.kind = 'EXPENSE' then t.amount else 0 end) exp
                  from finance_transactions t join finance_accounts a on a.id = t.account_id
                  where t.user_id = ? and a.currency = ? and t.occurred_on < ?
                  group by 1) x where inc > exp""", u, primary, firstOfMonth));
        // ended months with spending where every limited category stayed within its limit (same-currency accounts)
        m.put("budget_months", n("""
                with lim as (select id, monthly_limit, limit_currency from finance_categories
                             where user_id = ? and monthly_limit is not null and not archived),
                     months as (select distinct date_trunc('month', occurred_on) mo from finance_transactions
                                where user_id = ? and kind = 'EXPENSE' and occurred_on < ?),
                     spent as (select date_trunc('month', t.occurred_on) mo, t.category_id, sum(t.amount) s
                               from finance_transactions t join finance_accounts a on a.id = t.account_id join lim on lim.id = t.category_id
                               where t.user_id = ? and t.kind = 'EXPENSE' and a.currency = lim.limit_currency group by 1, 2)
                select count(*) from months mo where exists (select 1 from lim)
                  and not exists (select 1 from spent sp join lim on lim.id = sp.category_id where sp.mo = mo.mo and sp.s > lim.monthly_limit)""",
                u, u, firstOfMonth, u));
    }

    private void training(UUID u, Map<String, Long> m) {
        m.put("sessions", n("select count(*) from training_sessions where user_id = ?", u));
        m.put("strength", n("select count(*) from training_sessions where user_id = ? and kind = 'STRENGTH'", u));
        m.put("bjj", n("select count(*) from training_sessions where user_id = ? and kind = 'BJJ'", u));
        m.put("minutes", n("select coalesce(sum(duration_min), 0) from training_sessions where user_id = ?", u));
        m.put("sets", n("select count(*) from training_sets st join training_sessions se on se.id = st.session_id where se.user_id = ?", u));
        m.put("bjj_weeks", n("select count(*) from (select date_trunc('week', day) w from training_sessions where user_id = ? and kind = 'BJJ' group by 1 having count(*) >= 2) x", u));
        m.put("weeks_met", n("""
                select count(*) from (select date_trunc('week', day) w, count(distinct day) d from training_sessions where user_id = ? group by 1) x
                where x.d >= coalesce((select weekly_goal from training_settings where user_id = ?), 3)""", u, u));
        String belt = jdbc.query("select belt from training_settings where user_id = ?", (rs, i) -> rs.getString(1), u).stream().findFirst().orElse("WHITE");
        m.put("belt", (long) AchievementRules.beltIndex(belt));
    }

    private void closing(UUID u, Map<String, Long> m) {
        List<LocalDate> closed = days("select distinct day from daily_closings where user_id = ?", u);
        m.put("closed_days", (long) closed.size());
        m.put("closing_streak_best", (long) AchievementRules.longestRun(closed));
        m.put("positive_answers", n("select count(*) from closing_answers where user_id = ? and positive", u));
        m.put("full_closings", n("""
                select count(*) from (select day from daily_closings where user_id = ? group by day
                  having count(distinct topic) >= greatest(1, (select count(distinct topic) from closing_questions where user_id = ? and active))) x""", u, u));
        m.put("caught_up", n("select count(*) from daily_closings where user_id = ? and (closed_at at time zone 'UTC')::date = day + 1", u));
    }

    private void general(UUID u, GamificationProfile p, Map<String, Long> m) {
        int level = GamificationMath.levelOf(p.totalXp()).level();
        m.put("level", (long) level);
        m.put("rank", (long) GamificationMath.rankIndex(level));
        m.put("min_module_level", (long) Math.min(GamificationMath.levelOf(p.getXpFinance()).level(),
                Math.min(GamificationMath.levelOf(p.getXpRoutine()).level(), GamificationMath.levelOf(p.getXpTraining() + p.getXpBjj()).level())));
        m.put("tokens_earned", n("select coalesce(sum(tokens), 0) from gamification_events where user_id = ? and kind = 'AWARD' and reason not like 'achievement:%'", u));
        m.put("active_days", n("select count(distinct occurred_on) from gamification_events where user_id = ? and reason not like 'achievement:%'", u));
    }
}
