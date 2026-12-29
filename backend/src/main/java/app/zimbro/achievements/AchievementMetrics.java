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

    /** Counting metrics are collected and run together as one query with one scalar subquery each (one round trip, not 25). */
    private final ThreadLocal<List<Object[]>> pending = new ThreadLocal<>();
    private void later(Map<String, Long> m, String key, String sql, Object... args) { pending.get().add(new Object[] { key, sql, args }); }
    private void flush(Map<String, Long> m) {
        List<Object[]> list = pending.get();
        if (list.isEmpty()) return;
        StringBuilder q = new StringBuilder("select ");
        List<Object> args = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) {
            if (i > 0) q.append(", ");
            q.append('(').append((String) list.get(i)[1]).append(") as c").append(i);
            args.addAll(Arrays.asList((Object[]) list.get(i)[2]));
        }
        Map<String, Object> row = jdbc.queryForMap(q.toString(), args.toArray());
        for (int i = 0; i < list.size(); i++) {
            Object v = row.get("c" + i);
            m.put((String) list.get(i)[0], v == null ? 0L : ((Number) v).longValue());
        }
    }
    private List<LocalDate> days(String sql, Object... args) {
        return jdbc.query(sql, (rs, i) -> rs.getDate(1).toLocalDate(), args);
    }

    public Map<String, Long> read(UUID u, GamificationProfile p) {
        Map<String, Long> m = new HashMap<>();
        var s = jdbc.queryForMap("select timezone, day_start_time, primary_currency from user_settings where user_id = ?", u);
        LocalDate today = DayCalendar.today(Instant.now(), ZoneId.of((String) s.get("timezone")), ((java.sql.Time) s.get("day_start_time")).toLocalTime());
        String primary = (String) s.get("primary_currency");
        pending.set(new ArrayList<>());
        try {
            routine(u, today, m);
            finance(u, today, primary, m);
            training(u, m);
            closing(u, m);
            general(u, p, m);
            flush(m);
        } finally { pending.remove(); }
        return m;
    }

    private record H(UUID id, String frequency, String weekdays, LocalDate createdOn, boolean archived) {}

    private void routine(UUID u, LocalDate today, Map<String, Long> m) {
        later(m, "habit_done", "select count(*) from routine_habit_logs where user_id = ? and status = 'DONE'", u);
        later(m, "tasks_done", "select count(*) from routine_tasks where user_id = ? and done_on is not null", u);
        later(m, "tasks_on_time", "select count(*) from routine_tasks where user_id = ? and done_on is not null and due_on is not null and done_on <= due_on", u);
        // a project counts once it has at least two tasks and none open (the same rule that pays its bonus)
        later(m, "projects_done", "select count(*) from routine_projects p where p.user_id = ? and (select count(*) from routine_tasks t where t.project_id = p.id) >= 2"
            + " and not exists (select 1 from routine_tasks t where t.project_id = p.id and t.done_on is null)", u);
        later(m, "habit_max_done", "select coalesce(max(c), 0) from (select count(*) c from routine_habit_logs where user_id = ? and status = 'DONE' group by habit_id) x", u);
        later(m, "tasks_early", "select count(*) from routine_tasks where user_id = ? and done_on is not null and due_on is not null and done_on < due_on", u);
        later(m, "habit_kinds", "select count(distinct kind) from routine_habits where user_id = ? and not archived and kind <> 'OTHER'", u);
        later(m, "prayer_days", "select count(distinct day) from prayer_logs where user_id = ?", u);
        later(m, "books_done", "select count(*) from books where user_id = ? and finished_on is not null", u);
        later(m, "reading_days", "select count(*) from (select c.read_on from book_chapters c join books b on b.id = c.book_id where b.user_id = ?"
            + " union select l.day from book_page_logs l join books b on b.id = l.book_id where b.user_id = ?) x", u, u);
        later(m, "habits_same_day", "select coalesce(max(c), 0) from (select count(distinct habit_id) c from routine_habit_logs where user_id = ? and status = 'DONE' group by day) x", u);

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
        m.put("full_day_streak", (long) AchievementRules.longestRun(new ArrayList<>(full)));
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
        later(m, "tx_count", "select count(*) from finance_transactions where user_id = ? and kind <> 'TRANSFER' and coalesce(installment_no, 1) = 1", u);
        m.put("tx_streak_best", (long) AchievementRules.longestRun(days("select distinct occurred_on from finance_transactions where user_id = ? and kind <> 'TRANSFER' and coalesce(installment_no, 1) = 1", u)));
        later(m, "goals_done", "select count(*) from finance_goals where user_id = ? and completed_on is not null", u);
        later(m, "contributions", "select count(*) from finance_goal_contributions where user_id = ?", u);
        later(m, "imported", "select count(*) from finance_transactions where user_id = ? and import_hash is not null", u);
        later(m, "pay_received", "select count(*) from finance_pay_receipts r join finance_pay_plans p on p.id = r.plan_id where p.user_id = ?", u);
        later(m, "invoices_on_time", "select count(*) from finance_invoices i join finance_cards c on c.id = i.card_id where c.user_id = ? and i.paid_on is not null and i.paid_on <= i.due_on", u);
        later(m, "subs_tracked", "select count(*) from finance_recurrences where user_id = ? and subscription", u);
        later(m, "categories_used", "select count(distinct category_id) from finance_transactions where user_id = ? and category_id is not null", u);
        later(m, "limited_categories", "select count(*) from finance_categories where user_id = ? and monthly_limit is not null and not archived", u);
        Date firstOfMonth = Date.valueOf(today.withDayOfMonth(1));
        // months in the primary currency where income beat expenses (ended months only)
        later(m, "blue_months", """
                select count(*) from (
                  select date_trunc('month', t.occurred_on) mo,
                         sum(case when t.kind = 'INCOME' then t.amount else 0 end) inc,
                         sum(case when t.kind = 'EXPENSE' then t.amount else 0 end) exp
                  from finance_transactions t join finance_accounts a on a.id = t.account_id
                  where t.user_id = ? and a.currency = ? and t.occurred_on < ?
                  group by 1) x where inc > exp""", u, primary, firstOfMonth);
        // ended months with spending where every limited category stayed within its limit (same-currency accounts)
        later(m, "budget_months", """
                with lim as (select id, monthly_limit, limit_currency from finance_categories
                             where user_id = ? and monthly_limit is not null and not archived),
                     months as (select distinct date_trunc('month', occurred_on) mo from finance_transactions
                                where user_id = ? and kind = 'EXPENSE' and occurred_on < ?),
                     spent as (select date_trunc('month', t.occurred_on) mo, t.category_id, sum(t.amount) s
                               from finance_transactions t join finance_accounts a on a.id = t.account_id join lim on lim.id = t.category_id
                               where t.user_id = ? and t.kind = 'EXPENSE' and a.currency = lim.limit_currency group by 1, 2)
                select count(*) from months mo where exists (select 1 from lim)
                  and not exists (select 1 from spent sp join lim on lim.id = sp.category_id where sp.mo = mo.mo and sp.s > lim.monthly_limit)""",
                u, u, firstOfMonth, u);
    }

    private void training(UUID u, Map<String, Long> m) {
        later(m, "sessions", "select count(*) from training_sessions where user_id = ?", u);
        later(m, "strength", "select count(*) from training_sessions where user_id = ? and kind = 'STRENGTH'", u);
        later(m, "bjj", "select count(*) from training_sessions where user_id = ? and kind = 'BJJ'", u);
        later(m, "minutes", "select coalesce(sum(duration_min), 0) from training_sessions where user_id = ?", u);
        later(m, "sets", "select count(*) from training_sets st join training_sessions se on se.id = st.session_id where se.user_id = ?", u);
        later(m, "bjj_weeks", "select count(*) from (select date_trunc('week', day) w from training_sessions where user_id = ? and kind = 'BJJ' group by 1 having count(*) >= 2) x", u);
        later(m, "weeks_met", """
                select count(*) from (select date_trunc('week', day) w, count(distinct day) d from training_sessions where user_id = ? group by 1) x
                where x.d >= coalesce((select weekly_goal from training_settings where user_id = ?), 3)""", u, u);
        later(m, "long_sessions", "select count(*) from training_sessions where user_id = ? and duration_min >= 90", u);
        m.put("train_streak_best", (long) AchievementRules.longestRun(days("select distinct day from training_sessions where user_id = ?", u)));
        later(m, "water_days", "select count(*) from (select day from water_entries where user_id = ? group by day"
            + " having sum(ml) >= coalesce((select goal_ml from water_settings where user_id = ?), 2000)) x", u, u);
        later(m, "food_days", "select count(distinct day) from food_entries where user_id = ?", u);
        later(m, "weigh_ins", "select count(*) from weight_log where user_id = ?", u);
        String belt = jdbc.query("select belt from training_settings where user_id = ?", (rs, i) -> rs.getString(1), u).stream().findFirst().orElse("WHITE");
        m.put("belt", (long) AchievementRules.beltIndex(belt));
    }

    private void closing(UUID u, Map<String, Long> m) {
        List<LocalDate> closed = days("select distinct day from daily_closings where user_id = ?", u);
        m.put("closed_days", (long) closed.size());
        m.put("closing_streak_best", (long) AchievementRules.longestRun(closed));
        later(m, "positive_answers", "select count(*) from closing_answers where user_id = ? and positive", u);
        later(m, "full_closings", """
                select count(*) from (select day from daily_closings where user_id = ? group by day
                  having count(distinct topic) >= greatest(1, (select count(distinct topic) from closing_questions where user_id = ? and active))) x""", u, u);
        later(m, "caught_up", "select count(*) from daily_closings where user_id = ? and (closed_at at time zone 'UTC')::date = day + 1", u);
    }

    private void general(UUID u, GamificationProfile p, Map<String, Long> m) {
        int level = GamificationMath.levelOf(p.totalXp()).level();
        m.put("level", (long) level);
        m.put("rank", (long) GamificationMath.rankIndex(level));
        m.put("min_module_level", (long) Math.min(GamificationMath.levelOf(p.getXpFinance()).level(),
                Math.min(GamificationMath.levelOf(p.getXpRoutine()).level(), GamificationMath.levelOf(p.getXpTraining() + p.getXpBjj()).level())));
        later(m, "tokens_earned", "select coalesce(sum(tokens), 0) from gamification_events where user_id = ? and kind = 'AWARD' and reason not like 'achievement:%'", u);
        later(m, "life_goals_done", "select count(*) from life_goals where user_id = ? and completed_on is not null", u);
        later(m, "goal_steps_done", "select count(*) from life_goal_steps s join life_goals g on g.id = s.goal_id where g.user_id = ? and s.done_on is not null", u);
        later(m, "items_owned", "select count(*) from user_items where user_id = ?", u);
        later(m, "active_days", "select count(distinct occurred_on) from gamification_events where user_id = ? and reason not like 'achievement:%'", u);
    }
}
