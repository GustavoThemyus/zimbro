package app.zimbro.water;

import app.zimbro.calendar.DayCalendar;
import app.zimbro.config.ApiException;
import app.zimbro.gamification.GamificationService;
import app.zimbro.gamification.Module;
import app.zimbro.settings.UserSettings;
import app.zimbro.settings.UserSettingsRepository;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Water drunk per day against a goal the user sets. Reaching the goal pays a little once a day; dropping back below takes it back. */
@Service
public class WaterService {
    public static final int GOAL_DEFAULT = 2000, GOAL_MIN = 250, GOAL_MAX = 8000, ENTRY_MAX = 3000;
    public static final int REACH_TOKENS = 2, REACH_XP = 6;
    private final JdbcTemplate jdbc;
    private final UserSettingsRepository settings;
    private final GamificationService gamification;

    public WaterService(JdbcTemplate jdbc, UserSettingsRepository settings, GamificationService gamification) {
        this.jdbc = jdbc; this.settings = settings; this.gamification = gamification;
    }

    public record Entry(UUID id, int ml, Instant at, UUID habitId) {}
    public record State(String day, int goalMl, int totalMl, boolean reached, int streak, List<Entry> entries) {}
    public record Reward(int tokens, int xp) {}
    public record Change(State state, Reward reward, boolean reached) {}

    private LocalDate today(UUID userId, Instant now) {
        UserSettings u = settings.findById(userId).orElseThrow(() -> ApiException.notFound("no_settings", "No settings"));
        return DayCalendar.today(now, ZoneId.of(u.getTimezone()), u.getDayStartTime());
    }
    private int goal(UUID userId) {
        return jdbc.query("select goal_ml from water_settings where user_id = ?", (rs, i) -> rs.getInt(1), userId).stream().findFirst().orElse(GOAL_DEFAULT);
    }

    @Transactional(readOnly = true)
    public State state(UUID userId, Instant now) { return state(userId, today(userId, now)); }

    private State state(UUID userId, LocalDate day) {
        int goal = goal(userId);
        List<Entry> entries = jdbc.query("select id, ml, created_at, habit_id from water_entries where user_id = ? and day = ? order by created_at",
            (rs, i) -> new Entry((UUID) rs.getObject(1), rs.getInt(2), rs.getTimestamp(3).toInstant(), (UUID) rs.getObject(4)), userId, Date.valueOf(day));
        int total = entries.stream().mapToInt(Entry::ml).sum();
        // days the goal was reached in a row, ending today (or yesterday while today is still open)
        Set<LocalDate> hit = new HashSet<>(jdbc.query("select day from water_reward where user_id = ? and day >= ?",
            (rs, i) -> rs.getDate(1).toLocalDate(), userId, Date.valueOf(day.minusDays(400))));
        LocalDate d = hit.contains(day) ? day : day.minusDays(1);
        int streak = 0;
        while (hit.contains(d)) { streak++; d = d.minusDays(1); }
        return new State(day.toString(), goal, total, total >= goal, streak, entries);
    }

    @Transactional
    public Change add(UUID userId, int ml, Instant now) {
        if (ml < 1 || ml > ENTRY_MAX) throw ApiException.badRequest("validation", "Between 1 and " + ENTRY_MAX + " ml");
        LocalDate day = today(userId, now);
        jdbc.update("insert into water_entries (user_id, day, ml) values (?,?,?)", userId, Date.valueOf(day), ml);
        return settle(userId, day);
    }

    @Transactional
    public Change remove(UUID userId, UUID id, Instant now) {
        var days = jdbc.query("select day from water_entries where id = ? and user_id = ?", (rs, i) -> rs.getDate(1).toLocalDate(), id, userId);
        if (days.isEmpty()) throw ApiException.notFound("not_found", "Not found");
        jdbc.update("delete from water_entries where id = ?", id);
        return settle(userId, days.get(0));
    }

    @Transactional
    public Change setGoal(UUID userId, int ml, Instant now) {
        if (ml < GOAL_MIN || ml > GOAL_MAX) throw ApiException.badRequest("validation", "Goal between " + GOAL_MIN + " and " + GOAL_MAX + " ml");
        jdbc.update("insert into water_settings (user_id, goal_ml) values (?,?) on conflict (user_id) do update set goal_ml = excluded.goal_ml", userId, ml);
        return settle(userId, today(userId, now));
    }

    /** A habit linked to water: done logs its water for that day (once), undone takes that entry back. */
    @Transactional
    public Reward fromHabit(UUID userId, UUID habitId, LocalDate day, boolean done) {
        var rows = jdbc.queryForList("select water_ml from routine_habits where id = ?", Integer.class, habitId);
        Integer ml = rows.isEmpty() ? null : rows.get(0);
        int changed = done && ml != null
            ? jdbc.update("insert into water_entries (user_id, day, ml, habit_id) values (?,?,?,?) on conflict (habit_id, day) where habit_id is not null do nothing", userId, Date.valueOf(day), ml, habitId)
            : jdbc.update("delete from water_entries where habit_id = ? and day = ?", habitId, Date.valueOf(day));
        return changed == 0 ? new Reward(0, 0) : settle(userId, day).reward();
    }

    /** Pays the day's reward when the goal is reached, takes it back when it no longer is. */
    private Change settle(UUID userId, LocalDate day) {
        State s = state(userId, day);
        var paid = jdbc.query("select tokens, xp from water_reward where user_id = ? and day = ?", (rs, i) -> new int[] { rs.getInt(1), rs.getInt(2) }, userId, Date.valueOf(day));
        if (s.reached() && paid.isEmpty()) {
            var a = gamification.award(userId, Module.ROUTINE, REACH_TOKENS, REACH_XP, "water.goal", day);
            jdbc.update("insert into water_reward (user_id, day, tokens, xp) values (?,?,?,?)", userId, Date.valueOf(day), a.tokens(), a.xp());
            return new Change(state(userId, day), new Reward(a.tokens(), a.xp()), true);
        }
        if (!s.reached() && !paid.isEmpty()) {
            jdbc.update("delete from water_reward where user_id = ? and day = ?", userId, Date.valueOf(day));
            var r = gamification.revoke(userId, Module.ROUTINE, paid.get(0)[0], paid.get(0)[1], "water.goal", day);
            return new Change(state(userId, day), new Reward(r.tokens(), r.xp()), false);
        }
        return new Change(s, new Reward(0, 0), false);
    }
}
