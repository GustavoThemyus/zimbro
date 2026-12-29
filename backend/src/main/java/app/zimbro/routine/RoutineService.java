package app.zimbro.routine;

import app.zimbro.calendar.DayCalendar;
import app.zimbro.achievements.AchievementService;
import app.zimbro.config.ApiException;
import app.zimbro.gamification.GamificationService;
import app.zimbro.gamification.Module;
import app.zimbro.settings.UserSettings;
import app.zimbro.settings.UserSettingsRepository;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RoutineService {
    static final int MAX_HABIT_REWARDS_PER_DAY = 5, MAX_TASK_REWARDS_PER_DAY = 5, BACKFILL_DAYS = 7;

    private final JdbcTemplate jdbc;
    private final UserSettingsRepository settings;
    private final GamificationService gamification;
    private final AchievementService achievements;
    private final app.zimbro.achievements.AchievementJobs achievementJobs;
    private final app.zimbro.water.WaterService water;

    public RoutineService(JdbcTemplate jdbc, UserSettingsRepository settings, GamificationService gamification, AchievementService achievements,
                          app.zimbro.achievements.AchievementJobs achievementJobs, app.zimbro.water.WaterService water) {
        this.achievements = achievements; this.achievementJobs = achievementJobs; this.water = water;
        this.jdbc = jdbc; this.settings = settings; this.gamification = gamification;
    }

    /* ---------------- DTOs ---------------- */
    /** image: a ready-made picture key used as the habit's cover, or null. challenge: the optional 66-day challenge is on. */
    public record Habit(UUID id, String name, String icon, String color, String frequency, String weekdays, int timesPerWeek, boolean archived, String shift, String image, boolean challenge,
                        String prayerRule, List<UUID> prayerIds, Integer waterMl, String kind) {
        Habit withPrayers(List<UUID> ids) { return new Habit(id, name, icon, color, frequency, weekdays, timesPerWeek, archived, shift, image, challenge, prayerRule, ids, waterMl, kind); }
    }
    /** image: null keeps the cover, "" removes it, a ready-made key picks it. challenge: null keeps it (off on a new habit). */
    public record HabitInput(String name, String icon, String color, String frequency, String weekdays, Integer timesPerWeek, Boolean archived, String shift, String image, Boolean challenge,
                             String prayerRule, List<UUID> prayerIds, Integer waterMl, String kind) {}
    /** doneTotal: days marked done since the habit began (counts towards the 66 it takes to form it). */
    public record HabitToday(Habit habit, boolean scheduledToday, String status, int streak, int weekCount, int weekTarget, int doneTotal) {}
    /** doneAny: every habit marked done that day, times-per-week ones included (for comparing weeks). */
    public record DayCell(String day, int scheduled, int done, int skipped, boolean excused, boolean today, int doneAny) {}
    /** startedOn: set while the task is in progress (board column "Fazendo"); kept when it is done, so reopening brings it back there. */
    /** projectId: the project the task belongs to, or null for a loose task. */
    public record Task(UUID id, String title, String notes, String priority, String dueOn, String doneOn, boolean overdue, String startedOn, UUID projectId) {}
    public record TaskInput(String title, String notes, String priority, String dueOn, UUID projectId) {}
    public record Wildcards(int limit, int used) {}
    public record Reward(int tokens, int xp) {}
    /** shift: the part of the day it is now for the user (MORNING, AFTERNOON or NIGHT), so Today can show it first. */
    /** lastWeek: the same cells for the week before, to compare with. */
    /** dayStreak: days in a row with every scheduled habit covered (see RoutineRules.dayStreak). */
    public record Overview(String today, String weekStart, List<HabitToday> habits, List<DayCell> week, List<DayCell> lastWeek, List<Task> tasks, Wildcards wildcards, boolean excusedToday, String shift,
                           int dayStreak) {}
    public record CheckResult(Reward reward, int streak) {}
    public record Pending(UUID habitId, String name) {}

    /* ---------------- helpers ---------------- */
    private UserSettings s(UUID userId) { return settings.findById(userId).orElseThrow(() -> ApiException.notFound("no_settings", "No settings")); }
    private String shiftNow(UUID userId, Instant now) {
        UserSettings u = s(userId);
        return RoutineRules.shiftAt(now.atZone(ZoneId.of(u.getTimezone())).toLocalTime(), u.getDayStartTime());
    }
    public LocalDate today(UUID userId, Instant now) { UserSettings u = s(userId); return DayCalendar.today(now, ZoneId.of(u.getTimezone()), u.getDayStartTime()); }
    private static String name(String n, int max) {
        if (n == null || n.isBlank() || n.trim().length() > max) throw ApiException.badRequest("validation", "Invalid name");
        return n.trim();
    }
    private void owns(String table, UUID id, UUID userId) {
        Integer n = jdbc.queryForObject("select count(*) from " + table + " where id = ? and user_id = ?", Integer.class, id, userId);
        if (n == null || n == 0) throw ApiException.notFound("not_found", "Not found");
    }
    private static LocalDate date(String v, String field) {
        try { return LocalDate.parse(v); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid " + field); }
    }

    /* ---------------- habits ---------------- */
    private static Habit habit(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new Habit((UUID) rs.getObject("id"), rs.getString("name"), rs.getString("icon"), rs.getString("color"), rs.getString("frequency"),
            rs.getString("weekdays"), rs.getInt("times_per_week"), rs.getBoolean("archived"), rs.getString("shift"), rs.getString("image"), rs.getBoolean("challenge"), rs.getString("prayer_rule"), List.of(),
            (Integer) rs.getObject("water_ml"), rs.getString("kind"));
    }

    @Transactional(readOnly = true)
    public List<Habit> habits(UUID userId) {
        Map<UUID, List<UUID>> links = new HashMap<>();
        jdbc.query("select hp.habit_id, hp.prayer_id from habit_prayers hp join prayers p on p.id = hp.prayer_id where p.user_id = ? order by p.position, p.created_at",
            rs -> { links.computeIfAbsent(rs.getObject(1, UUID.class), k -> new ArrayList<>()).add(rs.getObject(2, UUID.class)); }, userId);
        return jdbc.query("select * from routine_habits where user_id = ? order by archived, position, created_at", (rs, i) -> habit(rs), userId)
            .stream().map(h -> h.withPrayers(links.getOrDefault(h.id(), List.of()))).toList();
    }

    private void validate(HabitInput in) {
        if (!Set.of("DAILY", "WEEKDAYS", "TIMES_PER_WEEK").contains(in.frequency())) throw ApiException.badRequest("validation", "Invalid frequency");
        if (in.weekdays() != null && !in.weekdays().matches("[01]{7}")) throw ApiException.badRequest("validation", "Invalid weekdays");
        if ("WEEKDAYS".equals(in.frequency()) && (in.weekdays() == null || !in.weekdays().contains("1"))) throw ApiException.badRequest("validation", "Pick at least one weekday");
        if (in.timesPerWeek() != null && (in.timesPerWeek() < 1 || in.timesPerWeek() > 7)) throw ApiException.badRequest("validation", "Invalid times per week");
        shift(in.shift());
        kind(in.kind());
    }
    /** The habit's area of life; null keeps it (OTHER on a new habit). */
    private static String kind(String k) {
        if (k == null || k.isBlank()) return null;
        if (!RoutineRules.KINDS.contains(k)) throw ApiException.badRequest("validation", "Invalid kind");
        return k;
    }
    /** Optional part of the day; blank means any time. */
    private static String shift(String s) {
        if (s == null || s.isBlank()) return null;
        if (!RoutineRules.SHIFTS.contains(s)) throw ApiException.badRequest("validation", "Invalid shift");
        return s;
    }
    private static String color(String c) { return c == null || !c.matches("#[0-9a-fA-F]{6}") ? "#8a8380" : c.toLowerCase(); }
    /** A cover key from the ready-made gallery; blank removes it. */
    private static String cover(String k) {
        if (k == null || k.isBlank()) return null;
        if (!app.zimbro.pictures.PictureRules.READY.contains(k)) throw ApiException.badRequest("validation", "Unknown picture");
        return k;
    }
    private static String prayerRule(String r) {
        if (!"ANY".equals(r) && !"ALL".equals(r)) throw ApiException.badRequest("validation", "Invalid prayer rule");
        return r;
    }
    /** Replaces the prayers that complete this habit; each must be the user's own (else 404), at most 10. */
    private void linkPrayers(UUID userId, UUID habitId, List<UUID> ids) {
        List<UUID> list = ids.stream().filter(Objects::nonNull).distinct().toList();
        if (list.size() > 10) throw ApiException.badRequest("validation", "At most 10 prayers per habit");
        for (UUID p : list) owns("prayers", p, userId);
        jdbc.update("delete from habit_prayers where habit_id = ?", habitId);
        for (UUID p : list) jdbc.update("insert into habit_prayers (habit_id, prayer_id) values (?, ?)", habitId, p);
    }
    private static String icon(String i) { return i == null || !i.matches("[a-z-]{2,30}") ? "check-circle" : i; }

    @Transactional
    public Habit createHabit(UUID userId, HabitInput in, Instant now) {
        validate(in);
        UUID id = jdbc.queryForObject("insert into routine_habits (user_id, name, icon, color, frequency, weekdays, times_per_week, created_on, shift, image, challenge, position) values (?,?,?,?,?,?,?,?,?,?,?, (select coalesce(max(position),0)+1 from routine_habits where user_id = ?)) returning id",
            UUID.class, userId, name(in.name(), 80), icon(in.icon()), color(in.color()), in.frequency(), in.weekdays() == null ? "1111111" : in.weekdays(),
            in.timesPerWeek() == null ? 3 : in.timesPerWeek(), Date.valueOf(today(userId, now)), shift(in.shift()), cover(in.image()), Boolean.TRUE.equals(in.challenge()), userId);
        if (in.prayerRule() != null) jdbc.update("update routine_habits set prayer_rule = ? where id = ?", prayerRule(in.prayerRule()), id);
        if (in.prayerIds() != null) linkPrayers(userId, id, in.prayerIds());
        setWater(id, in.waterMl());
        if (kind(in.kind()) != null) jdbc.update("update routine_habits set kind = ? where id = ?", in.kind(), id);
        return habits(userId).stream().filter((h) -> h.id().equals(id)).findFirst().orElseThrow();
    }

    /** waterMl: null keeps it, 0 turns it off, 50..3000 ml logs that much water when the habit is marked done. */
    private void setWater(UUID habitId, Integer ml) {
        if (ml == null) return;
        if (ml != 0 && (ml < 50 || ml > 3000)) throw ApiException.badRequest("validation", "Water between 50 and 3000 ml");
        jdbc.update("update routine_habits set water_ml = ? where id = ?", ml == 0 ? null : ml, habitId);
    }

    @Transactional
    public Habit updateHabit(UUID userId, UUID id, HabitInput in) {
        owns("routine_habits", id, userId);
        validate(in);
        jdbc.update("update routine_habits set name = ?, icon = ?, color = ?, frequency = ?, weekdays = ?, times_per_week = ?, archived = coalesce(?, archived), shift = ? where id = ?",
            name(in.name(), 80), icon(in.icon()), color(in.color()), in.frequency(), in.weekdays() == null ? "1111111" : in.weekdays(), in.timesPerWeek() == null ? 3 : in.timesPerWeek(), in.archived(), shift(in.shift()), id);
        if (in.image() != null) jdbc.update("update routine_habits set image = ? where id = ?", cover(in.image()), id);
        if (in.challenge() != null) jdbc.update("update routine_habits set challenge = ? where id = ?", in.challenge(), id);
        if (in.prayerRule() != null) jdbc.update("update routine_habits set prayer_rule = ? where id = ?", prayerRule(in.prayerRule()), id);
        if (in.prayerIds() != null) linkPrayers(userId, id, in.prayerIds());
        setWater(id, in.waterMl());
        if (kind(in.kind()) != null) jdbc.update("update routine_habits set kind = ? where id = ?", in.kind(), id);
        return habits(userId).stream().filter((h) -> h.id().equals(id)).findFirst().orElseThrow();
    }

    /** Saves the order the user dragged the habits into: every id must be one of theirs, each once. */
    @Transactional
    public List<Habit> reorderHabits(UUID userId, List<UUID> ids) {
        if (ids == null || ids.isEmpty() || new HashSet<>(ids).size() != ids.size()) throw ApiException.badRequest("validation", "Invalid order");
        if (ids.size() > 500) throw ApiException.badRequest("validation", "Invalid order");
        List<Object> args = new ArrayList<>(List.of(userId)); args.addAll(ids);
        Integer mine = jdbc.queryForObject("select count(*) from routine_habits where user_id = ? and id in (" + String.join(",", Collections.nCopies(ids.size(), "?")) + ")", Integer.class, args.toArray());
        if (mine == null || mine != ids.size()) throw ApiException.notFound("not_found", "Habit not found");
        for (int i = 0; i < ids.size(); i++) jdbc.update("update routine_habits set position = ? where id = ?", i + 1, ids.get(i));
        return habits(userId);
    }

    @Transactional
    public void deleteHabit(UUID userId, UUID id) { owns("routine_habits", id, userId); jdbc.update("delete from routine_habits where id = ?", id); }

    /* ---------------- settings, wildcards ---------------- */
    @Transactional
    public int wildcardLimit(UUID userId) {
        jdbc.update("insert into routine_settings (user_id) values (?) on conflict do nothing", userId);
        return jdbc.queryForObject("select wildcards_per_month from routine_settings where user_id = ?", Integer.class, userId);
    }

    @Transactional
    public int setWildcardLimit(UUID userId, int limit) {
        if (limit < 0 || limit > 15) throw ApiException.badRequest("validation", "Invalid limit");
        jdbc.update("insert into routine_settings (user_id, wildcards_per_month) values (?,?) on conflict (user_id) do update set wildcards_per_month = excluded.wildcards_per_month", userId, limit);
        return limit;
    }

    private int wildcardsUsed(UUID userId, YearMonth ym) {
        Date from = Date.valueOf(ym.atDay(1)), to = Date.valueOf(ym.atEndOfMonth());
        Integer a = jdbc.queryForObject("select count(*) from routine_habit_logs where user_id = ? and status = 'SKIP' and day between ? and ?", Integer.class, userId, from, to);
        Integer b = jdbc.queryForObject("select count(*) from routine_excused_days where user_id = ? and day between ? and ?", Integer.class, userId, from, to);
        return (a == null ? 0 : a) + (b == null ? 0 : b);
    }

    private void checkDay(LocalDate day, LocalDate today) {
        if (day.isAfter(today)) throw ApiException.badRequest("validation", "Date is in the future");
        if (day.isBefore(today.minusDays(BACKFILL_DAYS))) throw ApiException.badRequest("validation", "Date is too old");
    }

    /* ---------------- check-in ---------------- */
    /** Marks a habit; one linked to water also logs (or takes back) its water for that day. */
    @Transactional
    public CheckResult check(UUID userId, UUID habitId, LocalDate day, String status, Instant now) {
        CheckResult r = checkHabit(userId, habitId, day, status, now);
        var w = water.fromHabit(userId, habitId, day, "DONE".equals(status));
        return w.tokens() == 0 && w.xp() == 0 ? r : new CheckResult(new Reward(r.reward().tokens() + w.tokens(), r.reward().xp() + w.xp()), r.streak());
    }

    private CheckResult checkHabit(UUID userId, UUID habitId, LocalDate day, String status, Instant now) {
        owns("routine_habits", habitId, userId);
        LocalDate today = today(userId, now);
        checkDay(day, today);
        if (!Set.of("DONE", "SKIP", "NONE").contains(status)) throw ApiException.badRequest("validation", "Invalid status");
        String current = jdbc.query("select status from routine_habit_logs where habit_id = ? and day = ?", (rs, i) -> rs.getString(1), habitId, Date.valueOf(day)).stream().findFirst().orElse(null);
        if ("NONE".equals(status)) {
            jdbc.update("delete from routine_habit_logs where habit_id = ? and day = ?", habitId, Date.valueOf(day));
            int streak = streakOf(userId, habitId, today);
            return new CheckResult("DONE".equals(current) ? undoHabit(userId, habitId, day, streak, today) : new Reward(0, 0), streak);
        }
        if ("SKIP".equals(status) && !"SKIP".equals(current)) {
            if (wildcardsUsed(userId, YearMonth.from(day)) >= wildcardLimit(userId)) throw ApiException.conflict("no_wildcards", "No wildcards left this month");
        }
        jdbc.update("insert into routine_habit_logs (habit_id, user_id, day, status) values (?,?,?,?) on conflict (habit_id, day) do update set status = excluded.status",
            habitId, userId, Date.valueOf(day), status);
        int tokens = 0, xp = 0;
        int streak = streakOf(userId, habitId, today);
        if ("DONE".equals(current) && !"DONE".equals(status)) return new CheckResult(undoHabit(userId, habitId, day, streak, today), streak);
        if ("DONE".equals(status) && !day.isBefore(today.minusDays(1))) {
            var a = rewardOnce(userId, "habit:" + habitId + ":" + day, day, "habit:%:" + day, MAX_HABIT_REWARDS_PER_DAY, 1, 4, "routine.habit", today);
            tokens += a.tokens(); xp += a.xp();
            String freq = jdbc.queryForObject("select frequency from routine_habits where id = ?", String.class, habitId);
            if (RoutineRules.streakMilestone(freq, streak)) {
                var m = rewardOnce(userId, "streak:" + habitId + ":" + freq + ":" + streak, today, null, 0, 5, 20, "routine.streak." + streak, today);
                tokens += m.tokens(); xp += m.xp();
            }
            if (challengeOn(habitId) && doneTotal(habitId) >= RoutineRules.FORMED_DAYS) {
                var f = rewardOnce(userId, "formed:" + habitId, today, null, 0, RoutineRules.FORMED_TOKENS, RoutineRules.FORMED_XP, "routine.formed", today);
                tokens += f.tokens(); xp += f.xp();
            }
        }
        if (!"NONE".equals(status) && !day.isBefore(today.minusDays(1))) {
            var d = settleDayStreak(userId, today);
            tokens += d.tokens(); xp += d.xp();
        }
        return new CheckResult(new Reward(tokens, xp), streak);
    }

    /* ---------------- day streak ---------------- */
    private RoutineRules.DayStreak dayStreakOf(UUID userId, LocalDate today) {
        LocalDate from = today.minusDays(800);
        var logs = logsOfAll(userId, from, today);
        List<RoutineRules.Sched> hs = rows(userId, true).stream()
            .map((h) -> new RoutineRules.Sched(h.frequency(), h.weekdays(), h.created(), logs.getOrDefault(h.id(), Map.of()))).toList();
        return RoutineRules.dayStreak(hs, excusedOf(userId, from, today), today);
    }

    /** Pays the day-streak milestone (7, 30, 100) once for the run that reached it; only for a run still going. */
    private Reward settleDayStreak(UUID userId, LocalDate today) {
        var s = dayStreakOf(userId, today);
        int[] pay = RoutineRules.DAY_STREAK_BONUS.get(s.days());
        if (pay == null || s.last() == null || s.last().isBefore(today.minusDays(1))) return new Reward(0, 0);
        return rewardOnce(userId, "daystreak:" + s.days() + ":" + s.last(), today, null, 0, pay[0], pay[1], "routine.daystreak." + s.days(), today);
    }

    /** Pays once per key; a cap per day (by key pattern) stops farming. */
    /** Pays once per key (package use: appointments too). */
    public Reward rewardOnce(UUID userId, String key, LocalDate day, String capPattern, int cap, int tokens, int xp, String reason, LocalDate today) {
        if (capPattern != null) {
            Integer n = jdbc.queryForObject("select count(*) from routine_reward where user_id = ? and key like ? and day = ?", Integer.class, userId, capPattern, Date.valueOf(day));
            if (n != null && n >= cap) return new Reward(0, 0);
        }
        if (jdbc.update("insert into routine_reward (user_id, key, day) values (?,?,?) on conflict do nothing", userId, key, Date.valueOf(day)) == 0) return new Reward(0, 0);
        var a = gamification.award(userId, Module.ROUTINE, tokens, xp, reason, today);
        jdbc.update("update routine_reward set tokens = ?, xp = ? where user_id = ? and key = ?", a.tokens(), a.xp(), userId, key);
        return new Reward(a.tokens(), a.xp());
    }

    /**
     * Takes back what a reward key paid and frees the key, so doing the thing again pays again (and only once).
     * Rows from before amounts were stored fall back to the amounts given. Returns the (negative) amounts taken.
     */
    public Reward revokeKey(UUID userId, String key, int fallbackTokens, int fallbackXp, String reason, LocalDate today) {
        var row = jdbc.query("select tokens, xp from routine_reward where user_id = ? and key = ?",
            (rs, i) -> new int[] { rs.getObject(1) == null ? fallbackTokens : rs.getInt(1), rs.getObject(2) == null ? fallbackXp : rs.getInt(2) }, userId, key);
        if (row.isEmpty()) return new Reward(0, 0);
        jdbc.update("delete from routine_reward where user_id = ? and key = ?", userId, key);
        var r = gamification.revoke(userId, Module.ROUTINE, row.get(0)[0], row.get(0)[1], reason, today);
        return new Reward(r.tokens(), r.xp());
    }

    /** Achievement tiers reached in the last two days that the numbers no longer support are taken back too. */
    public Reward undoAchievements(UUID userId, LocalDate today) {
        if (achievementJobs.async()) { achievementJobs.revokeLostSoon(userId, today); return new Reward(0, 0); }
        var r = achievements.revokeLost(userId, today);
        return new Reward(r.tokens(), r.xp());
    }

    private boolean challengeOn(UUID habitId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("select challenge from routine_habits where id = ?", Boolean.class, habitId));
    }
    private int doneTotal(UUID habitId) {
        Integer n = jdbc.queryForObject("select count(*) from routine_habit_logs where habit_id = ? and status = 'DONE'", Integer.class, habitId);
        return n == null ? 0 : n;
    }

    private static Reward plus(Reward a, Reward b) { return new Reward(a.tokens() + b.tokens(), a.xp() + b.xp()); }

    /** A habit day went from done to not done: undo its reward, the streak bonuses it reached and a weekly bonus it completed. */
    private Reward undoHabit(UUID userId, UUID habitId, LocalDate day, int streakNow, LocalDate today) {
        Reward out = revokeKey(userId, "habit:" + habitId + ":" + day, 1, 4, "routine.habit", today);
        // streak bonuses paid in the last two days for a streak the habit no longer has
        for (String key : jdbc.queryForList("select key from routine_reward where user_id = ? and key like ? and day >= ?", String.class,
                userId, "streak:" + habitId + ":%", Date.valueOf(today.minusDays(1)))) {
            int n = Integer.parseInt(key.substring(key.lastIndexOf(':') + 1));
            if (streakNow < n) out = plus(out, revokeKey(userId, key, 5, 20, "routine.streak." + n, today));
        }
        int days = dayStreakOf(userId, today).days();
        for (String key : jdbc.queryForList("select key from routine_reward where user_id = ? and key like 'daystreak:%' and day >= ?", String.class, userId, Date.valueOf(today.minusDays(1)))) {
            int n = Integer.parseInt(key.split(":")[1]);
            int[] pay = RoutineRules.DAY_STREAK_BONUS.getOrDefault(n, new int[] { 0, 0 });
            if (days < n) out = plus(out, revokeKey(userId, key, pay[0], pay[1], "routine.daystreak." + n, today));
        }
        if (doneTotal(habitId) < RoutineRules.FORMED_DAYS)
            out = plus(out, revokeKey(userId, "formed:" + habitId, RoutineRules.FORMED_TOKENS, RoutineRules.FORMED_XP, "routine.formed", today));
        LocalDate monday = RoutineRules.weekStart(day);
        if (monday.isBefore(RoutineRules.weekStart(today)) && !weekCovered(userId, monday)) out = plus(out, revokeKey(userId, "week:" + monday, 8, 30, "routine.week", today));
        return plus(out, undoAchievements(userId, today));
    }

    private record HabitRow(UUID id, String frequency, String weekdays, int times, LocalDate created) {}
    private List<HabitRow> rows(UUID userId, boolean activeOnly) {
        return jdbc.query("select id, frequency, weekdays, times_per_week, created_on from routine_habits where user_id = ?" + (activeOnly ? " and not archived" : ""),
            (rs, i) -> new HabitRow((UUID) rs.getObject(1), rs.getString(2), rs.getString(3), rs.getInt(4), rs.getDate(5).toLocalDate()), userId);
    }
    private Map<LocalDate, String> logsOf(UUID habitId, LocalDate from, LocalDate to) {
        Map<LocalDate, String> m = new HashMap<>();
        jdbc.query("select day, status from routine_habit_logs where habit_id = ? and day between ? and ?", rs -> { m.put(rs.getDate(1).toLocalDate(), rs.getString(2)); }, habitId, Date.valueOf(from), Date.valueOf(to));
        return m;
    }
    /** Every habit's log in one query (instead of one per habit). */
    private Map<UUID, Map<LocalDate, String>> logsOfAll(UUID userId, LocalDate from, LocalDate to) {
        Map<UUID, Map<LocalDate, String>> m = new HashMap<>();
        jdbc.query("select habit_id, day, status from routine_habit_logs where user_id = ? and day between ? and ?",
            rs -> { m.computeIfAbsent((UUID) rs.getObject(1), (k) -> new HashMap<>()).put(rs.getDate(2).toLocalDate(), rs.getString(3)); }, userId, Date.valueOf(from), Date.valueOf(to));
        return m;
    }
    private Set<LocalDate> excusedOf(UUID userId, LocalDate from, LocalDate to) {
        return new HashSet<>(jdbc.query("select day from routine_excused_days where user_id = ? and day between ? and ?", (rs, i) -> rs.getDate(1).toLocalDate(), userId, Date.valueOf(from), Date.valueOf(to)));
    }
    private int streakOf(UUID userId, UUID habitId, LocalDate today) {
        HabitRow h = rows(userId, false).stream().filter((r) -> r.id().equals(habitId)).findFirst().orElseThrow();
        LocalDate from = today.minusDays(800);
        return RoutineRules.streak(h.frequency(), h.weekdays(), h.times(), logsOf(habitId, from, today), excusedOf(userId, from, today), today, h.created());
    }

    /* ---------------- excused day ("imprevisto") ---------------- */
    @Transactional
    public Wildcards excuse(UUID userId, LocalDate day, boolean on, Instant now) {
        LocalDate today = today(userId, now);
        checkDay(day, today);
        boolean already = Boolean.TRUE.equals(jdbc.queryForObject("select exists(select 1 from routine_excused_days where user_id = ? and day = ?)", Boolean.class, userId, Date.valueOf(day)));
        if (on && !already) {
            if (wildcardsUsed(userId, YearMonth.from(day)) >= wildcardLimit(userId)) throw ApiException.conflict("no_wildcards", "No wildcards left this month");
            jdbc.update("insert into routine_excused_days (user_id, day) values (?,?)", userId, Date.valueOf(day));
        } else if (!on) jdbc.update("delete from routine_excused_days where user_id = ? and day = ?", userId, Date.valueOf(day));
        return new Wildcards(wildcardLimit(userId), wildcardsUsed(userId, YearMonth.from(today)));
    }

    /* ---------------- tasks ---------------- */
    private Task task(java.sql.ResultSet rs, LocalDate today) throws java.sql.SQLException {
        LocalDate due = rs.getDate("due_on") == null ? null : rs.getDate("due_on").toLocalDate();
        boolean done = rs.getDate("done_on") != null;
        return new Task((UUID) rs.getObject("id"), rs.getString("title"), rs.getString("notes"), rs.getString("priority"), due == null ? null : due.toString(),
            done ? rs.getDate("done_on").toString() : null, !done && due != null && due.isBefore(today),
            rs.getDate("started_on") == null ? null : rs.getDate("started_on").toString(), (UUID) rs.getObject("project_id"));
    }

    /** A project's tasks: all of them, done ones too however old (the project page shows its whole history). */
    @Transactional(readOnly = true)
    public List<Task> projectTasks(UUID userId, UUID projectId, Instant now) {
        owns("routine_projects", projectId, userId);
        LocalDate today = today(userId, now);
        return jdbc.query("select * from routine_tasks where project_id = ? order by done_on nulls first, due_on nulls last, "
            + "case priority when 'HIGH' then 0 when 'NORMAL' then 1 else 2 end, created_at", (rs, i) -> task(rs, today), projectId);
    }

    @Transactional(readOnly = true)
    public List<Task> tasks(UUID userId, boolean includeDone, Instant now) {
        LocalDate today = today(userId, now);
        String sql = "select * from routine_tasks where user_id = ?" + (includeDone ? " and (done_on is null or done_on >= ?)" : " and done_on is null")
            + " order by done_on nulls first, due_on nulls last, case priority when 'HIGH' then 0 when 'NORMAL' then 1 else 2 end, created_at";
        return includeDone ? jdbc.query(sql, (rs, i) -> task(rs, today), userId, Date.valueOf(today.minusDays(14))) : jdbc.query(sql, (rs, i) -> task(rs, today), userId);
    }

    private Task one(UUID userId, UUID id, Instant now) {
        LocalDate today = today(userId, now);
        return jdbc.query("select * from routine_tasks where id = ?", (rs, i) -> task(rs, today), id).get(0);
    }

    private static String prio(String p) {
        if (p == null) return "NORMAL";
        if (!Set.of("LOW", "NORMAL", "HIGH").contains(p)) throw ApiException.badRequest("validation", "Invalid priority");
        return p;
    }

    /* ---- projects: the bonus lives here, with the task rewards; the project itself is in ProjectService ---- */
    private UUID projectOf(UUID taskId) {
        return jdbc.queryForObject("select project_id from routine_tasks where id = ?", UUID.class, taskId);
    }
    private UUID ownProject(UUID userId, UUID projectId) {
        if (projectId != null) owns("routine_projects", projectId, userId);
        return projectId;
    }
    /** [total tasks, open tasks] of a project. */
    private int[] projectCount(UUID projectId) {
        return jdbc.queryForObject("select count(*), count(*) filter (where done_on is null) from routine_tasks where project_id = ?",
            (rs, i) -> new int[] { rs.getInt(1), rs.getInt(2) }, projectId);
    }
    static boolean projectComplete(int[] c) { return c[0] >= RoutineRules.PROJECT_MIN_TASKS && c[1] == 0; }
    /** The project is no longer complete (a task reopened, added or moved out): take back its bonus, if it had one. */
    private Reward recheckProject(UUID userId, UUID projectId, LocalDate today) {
        if (projectId == null || projectComplete(projectCount(projectId))) return new Reward(0, 0);
        Reward r = revokeKey(userId, "project:" + projectId, 0, 0, "routine.project", today);
        if (r.tokens() != 0 || r.xp() != 0) r = plus(r, undoAchievements(userId, today));
        return r;
    }

    @Transactional
    public Task createTask(UUID userId, TaskInput in, Instant now) {
        UUID project = ownProject(userId, in.projectId());
        UUID id = jdbc.queryForObject("insert into routine_tasks (user_id, title, notes, priority, due_on, project_id) values (?,?,?,?,?,?) returning id", UUID.class,
            userId, name(in.title(), 160), in.notes() == null ? "" : in.notes().trim().substring(0, Math.min(500, in.notes().trim().length())), prio(in.priority()),
            in.dueOn() == null || in.dueOn().isBlank() ? null : Date.valueOf(date(in.dueOn(), "due date")), project);
        recheckProject(userId, project, today(userId, now));
        return one(userId, id, now);
    }

    @Transactional
    public Task updateTask(UUID userId, UUID id, TaskInput in, Instant now) {
        owns("routine_tasks", id, userId);
        UUID before = projectOf(id), project = ownProject(userId, in.projectId());
        jdbc.update("update routine_tasks set title = ?, notes = ?, priority = ?, due_on = ?, project_id = ? where id = ?", name(in.title(), 160),
            in.notes() == null ? "" : in.notes().trim().substring(0, Math.min(500, in.notes().trim().length())), prio(in.priority()),
            in.dueOn() == null || in.dueOn().isBlank() ? null : Date.valueOf(date(in.dueOn(), "due date")), project, id);
        if (!Objects.equals(before, project)) {
            LocalDate today = today(userId, now);
            recheckProject(userId, before, today);
            recheckProject(userId, project, today);
        }
        return one(userId, id, now);
    }

    @Transactional
    public void deleteTask(UUID userId, UUID id, Instant now) {
        owns("routine_tasks", id, userId);
        UUID project = projectOf(id);
        jdbc.update("delete from routine_tasks where id = ?", id);
        recheckProject(userId, project, today(userId, now));
    }

    /** Moves an open task into "in progress" (on) or back to "to do" (off). No reward: that is paid when it is done. */
    @Transactional
    public Task startTask(UUID userId, UUID id, boolean on, Instant now) {
        owns("routine_tasks", id, userId);
        jdbc.update("update routine_tasks set started_on = ? where id = ? and done_on is null", on ? Date.valueOf(today(userId, now)) : null, id);
        return one(userId, id, now);
    }

    /** projectDone: this task closed its project (the reward includes the project bonus, if the day's cap allowed it). */
    public record TaskResult(Task task, Reward reward, boolean projectDone) {}

    @Transactional
    public TaskResult completeTask(UUID userId, UUID id, Instant now) {
        owns("routine_tasks", id, userId);
        LocalDate today = today(userId, now);
        var cur = jdbc.query("select done_on, due_on, priority from routine_tasks where id = ?", (rs, i) -> new Object[]{rs.getDate(1), rs.getDate(2), rs.getString(3)}, id).get(0);
        if (cur[0] != null) return new TaskResult(one(userId, id, now), new Reward(0, 0), false);
        jdbc.update("update routine_tasks set done_on = ? where id = ?", Date.valueOf(today), id);
        boolean onTime = cur[1] != null && !today.isAfter(((Date) cur[1]).toLocalDate());
        String p = (String) cur[2];
        var r = rewardOnce(userId, "task:" + id, today, "task:%", MAX_TASK_REWARDS_PER_DAY, RoutineRules.taskTokens(p, onTime), RoutineRules.taskXp(p, onTime), "routine.task", today);
        UUID project = projectOf(id);
        boolean projectDone = false;
        if (project != null) {
            int[] c = projectCount(project);
            if (projectComplete(c)) {
                projectDone = true;
                r = plus(r, rewardOnce(userId, "project:" + project, today, "project:%", RoutineRules.MAX_PROJECT_BONUSES_PER_DAY,
                    RoutineRules.projectTokens(c[0]), RoutineRules.projectXp(c[0]), "routine.project", today));
            }
        }
        return new TaskResult(one(userId, id, now), r, projectDone);
    }

    @Transactional
    public Task reopenTask(UUID userId, UUID id, Instant now) {
        owns("routine_tasks", id, userId);
        var cur = jdbc.queryForMap("select done_on, due_on, priority from routine_tasks where id = ?", id);
        jdbc.update("update routine_tasks set done_on = null where id = ?", id);
        if (cur.get("done_on") != null) {
            // reopening takes back what completing paid; completing again pays again, once
            LocalDate today = today(userId, now), done = ((Date) cur.get("done_on")).toLocalDate();
            boolean onTime = cur.get("due_on") != null && !done.isAfter(((Date) cur.get("due_on")).toLocalDate());
            String p = (String) cur.get("priority");
            revokeKey(userId, "task:" + id, RoutineRules.taskTokens(p, onTime), RoutineRules.taskXp(p, onTime), "routine.task", today);
            recheckProject(userId, projectOf(id), today);
            undoAchievements(userId, today);
        }
        return one(userId, id, now);
    }

    /* ---------------- month grid ---------------- */
    /**
     * met = done, wildcard or excused days; due = days that counted so far (today only once it is met).
     * pct and prevPct (previous month) are null when nothing was due; streak is the current one, as of today.
     */
    public record MonthHabit(UUID id, String name, String icon, String color, String shift, String frequency, List<String> cells,
                             int done, int met, int due, Integer pct, Integer prevPct, int streak) {}
    /** due/met count habits with fixed days (done, wildcard or excused = met); pct is null when nothing was due or the day has not come. */
    public record MonthDay(String day, int due, int met, Integer pct, boolean excused, boolean editable) {}
    public record Month(String month, String today, List<MonthHabit> habits, List<MonthDay> days) {}

    @Transactional(readOnly = true)
    public Month month(UUID userId, String ym, Instant now) {
        LocalDate today = today(userId, now);
        YearMonth m;
        try { m = ym == null || ym.isBlank() ? YearMonth.from(today) : YearMonth.parse(ym); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid month"); }
        if (m.isAfter(YearMonth.from(today)) || m.isBefore(YearMonth.from(today).minusYears(5))) throw ApiException.badRequest("validation", "Invalid month");
        LocalDate first = m.atDay(1), last = m.atEndOfMonth();
        Set<LocalDate> excused = excusedOf(userId, first, last);
        Map<UUID, LocalDate> created = new HashMap<>();
        for (HabitRow r : rows(userId, true)) created.put(r.id(), r.created());
        List<MonthHabit> hs = new ArrayList<>();
        int n = m.lengthOfMonth();
        int[] due = new int[n], met = new int[n];
        LocalDate prevFirst = first.minusMonths(1);
        Set<LocalDate> excusedAll = excusedOf(userId, today.minusDays(800).isBefore(prevFirst) ? today.minusDays(800) : prevFirst, today.isAfter(last) ? today : last);
        LocalDate monthFrom = today.minusDays(800).isBefore(prevFirst) ? today.minusDays(800) : prevFirst;
        Map<UUID, Map<LocalDate, String>> allLogs = logsOfAll(userId, monthFrom, today.isAfter(last) ? today : last);
        for (Habit h : habits(userId)) {
            if (h.archived()) continue;
            LocalDate born = created.get(h.id());
            Map<LocalDate, String> logs = allLogs.getOrDefault(h.id(), Map.of());
            List<String> cells = new ArrayList<>(n);
            for (int i = 0; i < n; i++) {
                LocalDate d = first.plusDays(i);
                String c = RoutineRules.cell(h.frequency(), h.weekdays(), born, logs.get(d), excused.contains(d), d, today);
                cells.add(c);
                boolean fixed = !"TIMES_PER_WEEK".equals(h.frequency());
                if (fixed && !"OFF".equals(c)) { due[i]++; if (!"MISSED".equals(c) && !"OPEN".equals(c)) met[i]++; }
            }
            int[] cur = RoutineRules.monthScore(h.frequency(), h.weekdays(), h.timesPerWeek(), born, logs, excusedAll, first, last, today);
            int[] prev = RoutineRules.monthScore(h.frequency(), h.weekdays(), h.timesPerWeek(), born, logs, excusedAll, prevFirst, first.minusDays(1), today);
            int streak = RoutineRules.streak(h.frequency(), h.weekdays(), h.timesPerWeek(), logs, excusedAll, today, born);
            hs.add(new MonthHabit(h.id(), h.name(), h.icon(), h.color(), h.shift(), h.frequency(), cells,
                cur[0], cur[1], cur[2], pctOf(cur), pctOf(prev), streak));
        }
        List<MonthDay> days = new ArrayList<>(n);
        for (int i = 0; i < n; i++) {
            LocalDate d = first.plusDays(i);
            boolean editable = !d.isAfter(today) && !d.isBefore(today.minusDays(1));
            // today is still open: it only gets a point once something was done, so the line does not dive to 0% every morning
            boolean noPoint = due[i] == 0 || d.isAfter(today) || (d.equals(today) && met[i] == 0);
            days.add(new MonthDay(d.toString(), due[i], met[i], noPoint ? null : Math.round(met[i] * 100f / due[i]), excused.contains(d), editable));
        }
        return new Month(m.toString(), today.toString(), hs, days);
    }

    /** What a goal shows of a habit it leans on: its streak and how much of this month it met. */
    public record HabitSummary(UUID id, String name, String icon, String color, int streak, Integer monthPct) {}

    /** The given habits of this user (others are left out), with streak and this month's share, in the order of the ids. */
    @Transactional(readOnly = true)
    public List<HabitSummary> habitSummaries(UUID userId, Collection<UUID> ids, Instant now) {
        if (ids.isEmpty()) return List.of();
        LocalDate today = today(userId, now), first = today.withDayOfMonth(1), from = today.minusDays(800);
        Set<LocalDate> excused = excusedOf(userId, from, today);
        Map<UUID, HabitRow> rows = new HashMap<>();
        for (HabitRow r : rows(userId, false)) rows.put(r.id(), r);
        Map<UUID, Habit> byId = new HashMap<>();
        for (Habit h : habits(userId)) byId.put(h.id(), h);
        List<HabitSummary> out = new ArrayList<>();
        Map<UUID, Map<LocalDate, String>> allLogs = logsOfAll(userId, from, today);
        for (UUID id : ids) {
            Habit h = byId.get(id); HabitRow r = rows.get(id);
            if (h == null || r == null) continue;
            Map<LocalDate, String> logs = allLogs.getOrDefault(id, Map.of());
            int streak = RoutineRules.streak(r.frequency(), r.weekdays(), r.times(), logs, excused, today, r.created());
            int[] score = RoutineRules.monthScore(r.frequency(), r.weekdays(), r.times(), r.created(), logs, excused, first, today, today);
            out.add(new HabitSummary(id, h.name(), h.icon(), h.color(), streak, pctOf(score)));
        }
        return out;
    }

    private static Integer pctOf(int[] score) { return score[2] == 0 ? null : Math.min(100, Math.round(score[1] * 100f / score[2])); }

    /* ---------------- overview ---------------- */
    @Transactional
    public Overview overview(UUID userId, Instant now) {
        LocalDate today = today(userId, now);
        LocalDate monday = RoutineRules.weekStart(today);
        settleWeek(userId, today);
        Set<LocalDate> excused = excusedOf(userId, today.minusDays(800), today);
        List<Habit> all = habits(userId).stream().filter((h) -> !h.archived()).toList();
        Map<UUID, LocalDate> created = new HashMap<>();
        for (HabitRow r : rows(userId, true)) created.put(r.id(), r.created());

        List<HabitToday> list = new ArrayList<>();
        Map<UUID, Map<LocalDate, String>> logs = new HashMap<>();
        Map<UUID, Map<LocalDate, String>> allLogs = logsOfAll(userId, today.minusDays(800), today);
        for (Habit h : all) {
            Map<LocalDate, String> l = allLogs.getOrDefault(h.id(), new HashMap<>());
            logs.put(h.id(), l);
            int weekCount = 0;
            for (int k = 0; k < 7; k++) { String st = l.get(monday.plusDays(k)); if ("DONE".equals(st) || "SKIP".equals(st) || excused.contains(monday.plusDays(k))) weekCount++; }
            int target = "TIMES_PER_WEEK".equals(h.frequency()) ? h.timesPerWeek() : (int) java.util.stream.IntStream.range(0, 7).filter((k) -> RoutineRules.scheduled(h.frequency(), h.weekdays(), monday.plusDays(k))).count();
            list.add(new HabitToday(h, RoutineRules.scheduled(h.frequency(), h.weekdays(), today), l.get(today),
                RoutineRules.streak(h.frequency(), h.weekdays(), h.timesPerWeek(), l, excused, today, created.get(h.id())), weekCount, target,
                (int) l.values().stream().filter("DONE"::equals).count()));
        }
        List<DayCell> week = weekCells(all, created, logs, excused, monday, today);
        settleDayStreak(userId, today);
        int dayStreak = RoutineRules.dayStreak(all.stream().map((h) -> new RoutineRules.Sched(h.frequency(), h.weekdays(), created.get(h.id()), logs.get(h.id()))).toList(), excused, today).days();
        List<DayCell> lastWeek = weekCells(all, created, logs, excused, monday.minusDays(7), today);
        return new Overview(today.toString(), monday.toString(), list, week, lastWeek, tasks(userId, true, now),
            new Wildcards(wildcardLimit(userId), wildcardsUsed(userId, YearMonth.from(today))), excused.contains(today), shiftNow(userId, now), dayStreak);
    }

    private static List<DayCell> weekCells(List<Habit> all, Map<UUID, LocalDate> created, Map<UUID, Map<LocalDate, String>> logs, Set<LocalDate> excused, LocalDate monday, LocalDate today) {
        List<DayCell> week = new ArrayList<>();
        for (int k = 0; k < 7; k++) {
            LocalDate d = monday.plusDays(k);
            int sched = 0, done = 0, skipped = 0, any = 0;
            for (Habit h : all) {
                if ("DONE".equals(logs.get(h.id()).get(d))) any++;
                if ("TIMES_PER_WEEK".equals(h.frequency()) || d.isBefore(created.get(h.id())) || !RoutineRules.scheduled(h.frequency(), h.weekdays(), d)) continue;
                sched++;
                String st = logs.get(h.id()).get(d);
                if ("DONE".equals(st)) done++; else if ("SKIP".equals(st)) skipped++;
            }
            week.add(new DayCell(d.toString(), sched, done, skipped, excused.contains(d), d.equals(today), any));
        }
        return week;
    }

    /** Pays the weekly bonus for last week once, when every habit that applied was covered (done, skipped or excused). */
    @Transactional
    public int settleWeek(UUID userId, LocalDate today) {
        LocalDate lastMonday = RoutineRules.weekStart(today).minusWeeks(1);
        if (!weekCovered(userId, lastMonday)) return 0;
        var r = rewardOnce(userId, "week:" + lastMonday, today, null, 0, 8, 30, "routine.week", today);
        return r.tokens() > 0 ? 1 : 0;
    }

    /** Every habit that applied to the week was covered (done, skipped or excused); false when none applied. */
    private boolean weekCovered(UUID userId, LocalDate monday) {
        List<HabitRow> hs = rows(userId, true).stream().filter((h) -> RoutineRules.appliesToWeek(monday, h.created())).toList();
        if (hs.isEmpty()) return false;
        Set<LocalDate> excused = excusedOf(userId, monday, monday.plusDays(6));
        for (HabitRow h : hs) {
            if (!RoutineRules.weekMet(h.frequency(), h.weekdays(), h.times(), logsOf(h.id(), monday, monday.plusDays(6)), excused, monday, h.created())) return false;
        }
        return true;
    }

    /* ---------------- tick: slow penalty for overdue tasks ---------------- */
    @Transactional
    public int applyTaskPenalties(Instant now) {
        int n = 0;
        for (UUID userId : jdbc.queryForList("select distinct user_id from routine_tasks where done_on is null and due_on is not null", UUID.class)) {
            LocalDate today = today(userId, now);
            Integer maxOverdue = jdbc.queryForObject("select max(? - due_on) from routine_tasks where user_id = ? and done_on is null and due_on < ?", Integer.class, Date.valueOf(today), userId, Date.valueOf(today));
            if (maxOverdue == null || maxOverdue <= 0) continue;
            if (jdbc.update("insert into routine_penalty_log (user_id, day) values (?,?) on conflict do nothing", userId, Date.valueOf(today)) == 0) continue;
            var p = gamification.penalize(userId, Module.ROUTINE, maxOverdue, "routine.task-overdue", today, Math.max(1, gamification.dailyPenaltyCap(userId) / 2));
            if (p.tokens() < 0) n++;
        }
        return n;
    }

    /* ---------------- closing integration ---------------- */
    /** Habits scheduled that day with no check-in yet: the closing asks about them. */
    @Transactional(readOnly = true)
    public List<Pending> pendingHabits(UUID userId, LocalDate day) {
        List<Pending> out = new ArrayList<>();
        List<Habit> due = habits(userId).stream()
            .filter((h) -> !h.archived() && ("DAILY".equals(h.frequency()) || "WEEKDAYS".equals(h.frequency())) && RoutineRules.scheduled(h.frequency(), h.weekdays(), day)).toList();
        if (due.isEmpty()) return out;
        // a whole excused day asks nothing; otherwise one query each for start dates and that day's check-ins, not two per habit
        Date d = Date.valueOf(day);
        if (Boolean.TRUE.equals(jdbc.queryForObject("select exists(select 1 from routine_excused_days where user_id = ? and day = ?)", Boolean.class, userId, d))) return out;
        Map<UUID, LocalDate> created = new HashMap<>();
        jdbc.query("select id, created_on from routine_habits where user_id = ?", rs -> { created.put((UUID) rs.getObject(1), rs.getDate(2).toLocalDate()); }, userId);
        Set<UUID> logged = new HashSet<>(jdbc.queryForList("select habit_id from routine_habit_logs where user_id = ? and day = ?", UUID.class, userId, d));
        for (Habit h : due) {
            LocalDate since = created.get(h.id());
            if (since == null || day.isBefore(since) || logged.contains(h.id())) continue;
            out.add(new Pending(h.id(), h.name()));
        }
        return out;
    }

    /** The closing answered "yes" for this habit: record it without a separate habit reward (the closing pays its own). */
    @Transactional
    public void markDoneFromClosing(UUID userId, UUID habitId, LocalDate day) {
        owns("routine_habits", habitId, userId);
        jdbc.update("insert into routine_habit_logs (habit_id, user_id, day, status) values (?,?,?,'DONE') on conflict (habit_id, day) do nothing", habitId, userId, Date.valueOf(day));
    }
}
