package app.zimbro.training;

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
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TrainingService {
    static final int MAX_SESSION_REWARDS_PER_DAY = 2, MAX_PR_REWARDS_PER_DAY = 3, BACKFILL_DAYS = 7, MAX_SETS = 60;

    private final JdbcTemplate jdbc;
    private final UserSettingsRepository settings;
    private final GamificationService gamification;

    public TrainingService(JdbcTemplate jdbc, UserSettingsRepository settings, GamificationService gamification) {
        this.jdbc = jdbc; this.settings = settings; this.gamification = gamification;
    }

    /* ---------------- DTOs ---------------- */
    /** primary/secondary are muscle codes from {@link ExerciseMuscles}; source AUTO means guessed from the name. */
    public record Exercise(UUID id, String name, List<String> primary, List<String> secondary, String musclesSource) {}
    public record MusclesInput(List<String> primary, List<String> secondary, Boolean auto) {}
    public record Routine(UUID id, String name, List<Exercise> exercises) {}
    public record RoutineInput(String name, List<String> exercises) {}
    public record SetInput(String exercise, Integer reps, java.math.BigDecimal weight) {}
    public record SessionInput(String day, String kind, UUID routineId, String name, Integer durationMin, String bjjType, String notes, List<SetInput> sets, List<UUID> techniqueIds) {}
    public record SetView(String exercise, int setNo, int reps, java.math.BigDecimal weight) {}
    public record Session(UUID id, String day, String kind, UUID routineId, String name, Integer durationMin, String bjjType, String notes, String source, List<SetView> sets) {}
    public record Reward(int tokens, int xp) {}
    public record SessionResult(Session session, Reward reward, List<String> records) {}
    public record Settings(int weeklyGoal, String belt, int stripes) {}
    public record DayCell(String day, int sessions, boolean today) {}
    /** This week so far: minutes logged, strength sets and jiu-jitsu sessions. */
    public record WeekSummary(int minutes, int sets, int bjj) {}
    public record Overview(String today, String weekStart, Settings settings, List<DayCell> week, int weekDays, int weekStreak, List<Session> recent, WeekSummary summary) {}
    public record Point(String day, double best, double weight) {}
    public record History(Exercise exercise, List<Point> points, List<SetView> lastSets) {}

    /* ---------------- helpers ---------------- */
    private UserSettings s(UUID userId) { return settings.findById(userId).orElseThrow(() -> ApiException.notFound("no_settings", "No settings")); }
    private LocalDate today(UUID userId, Instant now) { UserSettings u = s(userId); return DayCalendar.today(now, ZoneId.of(u.getTimezone()), u.getDayStartTime()); }
    private static String name(String n, int max) {
        if (n == null || n.isBlank() || n.trim().length() > max) throw ApiException.badRequest("validation", "Invalid name");
        return n.trim();
    }
    private void owns(String table, UUID id, UUID userId) {
        Integer n = jdbc.queryForObject("select count(*) from " + table + " where id = ? and user_id = ?", Integer.class, id, userId);
        if (n == null || n == 0) throw ApiException.notFound("not_found", "Not found");
    }
    private static LocalDate day(String v) {
        try { return LocalDate.parse(v); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid day"); }
    }

    /* ---------------- settings ---------------- */
    @Transactional
    public Settings settings(UUID userId) {
        jdbc.update("insert into training_settings (user_id) values (?) on conflict do nothing", userId);
        return jdbc.queryForObject("select weekly_goal, belt, stripes from training_settings where user_id = ?", (rs, i) -> new Settings(rs.getInt(1), rs.getString(2), rs.getInt(3)), userId);
    }

    @Transactional
    public Settings updateSettings(UUID userId, Settings in) {
        if (in.weeklyGoal() < 1 || in.weeklyGoal() > 7) throw ApiException.badRequest("validation", "Invalid weekly goal");
        if (!TrainingRules.BELTS.contains(in.belt())) throw ApiException.badRequest("validation", "Invalid belt");
        if (in.stripes() < 0 || in.stripes() > 4) throw ApiException.badRequest("validation", "Invalid stripes");
        settings(userId);
        jdbc.update("update training_settings set weekly_goal = ?, belt = ?, stripes = ? where user_id = ?", in.weeklyGoal(), in.belt(), in.stripes(), userId);
        return settings(userId);
    }

    /* ---------------- exercises and routines ---------------- */
    /** Columns id, name, muscles, muscles_source. AUTO keeps no stored value, so a better dictionary improves old exercises too. */
    public static Exercise exercise(java.sql.ResultSet rs) throws java.sql.SQLException {
        String name = rs.getString(2), source = rs.getString(4);
        var m = "AUTO".equals(source) ? ExerciseMuscles.guess(name) : ExerciseMuscles.Muscles.decode(rs.getString(3));
        return new Exercise((UUID) rs.getObject(1), name, m.primary(), m.secondary(), source);
    }

    /** The user's correction, or back to the guess from the name. */
    @Transactional
    public Exercise setMuscles(UUID userId, UUID exerciseId, MusclesInput in) {
        owns("training_exercises", exerciseId, userId);
        if (in == null || Boolean.TRUE.equals(in.auto())) {
            jdbc.update("update training_exercises set muscles = null, muscles_source = 'AUTO' where id = ?", exerciseId);
        } else {
            var m = ExerciseMuscles.Muscles.of(in.primary(), in.secondary());
            jdbc.update("update training_exercises set muscles = ?, muscles_source = 'MANUAL' where id = ?", m.encode(), exerciseId);
        }
        return jdbc.queryForObject("select id, name, muscles, muscles_source from training_exercises where id = ?", (rs, i) -> exercise(rs), exerciseId);
    }

    private UUID exerciseId(UUID userId, String raw) {
        String n = name(raw, 80);
        var found = jdbc.query("select id from training_exercises where user_id = ? and lower(name) = lower(?)", (rs, i) -> (UUID) rs.getObject(1), userId, n);
        if (!found.isEmpty()) return found.get(0);
        return jdbc.queryForObject("insert into training_exercises (user_id, name) values (?,?) returning id", UUID.class, userId, n);
    }

    @Transactional(readOnly = true)
    public List<Exercise> exercises(UUID userId) {
        return jdbc.query("select id, name, muscles, muscles_source from training_exercises where user_id = ? order by lower(name)", (rs, i) -> exercise(rs), userId);
    }

    @Transactional(readOnly = true)
    public List<Routine> routines(UUID userId) {
        List<Routine> out = new ArrayList<>();
        for (var r : jdbc.query("select id, name from training_routines where user_id = ? order by position, name", (rs, i) -> new Object[]{rs.getObject(1), rs.getString(2)}, userId)) {
            var ex = jdbc.query("select e.id, e.name, e.muscles, e.muscles_source from training_routine_exercises re join training_exercises e on e.id = re.exercise_id where re.routine_id = ? order by re.position",
                (rs, i) -> exercise(rs), r[0]);
            out.add(new Routine((UUID) r[0], (String) r[1], ex));
        }
        return out;
    }

    private void fill(UUID userId, UUID routineId, List<String> names) {
        jdbc.update("delete from training_routine_exercises where routine_id = ?", routineId);
        if (names == null) return;
        if (names.size() > 40) throw ApiException.badRequest("validation", "Too many exercises");
        int pos = 0; Set<UUID> seen = new HashSet<>();
        for (String n : names) {
            UUID e = exerciseId(userId, n);
            if (seen.add(e)) jdbc.update("insert into training_routine_exercises (routine_id, exercise_id, position) values (?,?,?)", routineId, e, pos++);
        }
    }

    @Transactional
    public Routine createRoutine(UUID userId, RoutineInput in) {
        UUID id = jdbc.queryForObject("insert into training_routines (user_id, name, position) values (?,?, (select coalesce(max(position),0)+1 from training_routines where user_id = ?)) returning id",
            UUID.class, userId, name(in.name(), 60), userId);
        fill(userId, id, in.exercises());
        return routines(userId).stream().filter((r) -> r.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional
    public Routine updateRoutine(UUID userId, UUID id, RoutineInput in) {
        owns("training_routines", id, userId);
        jdbc.update("update training_routines set name = ? where id = ?", name(in.name(), 60), id);
        fill(userId, id, in.exercises());
        return routines(userId).stream().filter((r) -> r.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional
    public void deleteRoutine(UUID userId, UUID id) { owns("training_routines", id, userId); jdbc.update("delete from training_routines where id = ?", id); }

    /* ---------------- sessions ---------------- */
    private Reward rewardOnce(UUID userId, Module module, String key, LocalDate day, String capPattern, int cap, int tokens, int xp, String reason, LocalDate today) {
        if (capPattern != null) {
            Integer n = jdbc.queryForObject("select count(*) from training_reward where user_id = ? and key like ? and day = ?", Integer.class, userId, capPattern, Date.valueOf(day));
            if (n != null && n >= cap) return new Reward(0, 0);
        }
        if (jdbc.update("insert into training_reward (user_id, key, day) values (?,?,?) on conflict do nothing", userId, key, Date.valueOf(day)) == 0) return new Reward(0, 0);
        var a = gamification.award(userId, module, tokens, xp, reason, today);
        return new Reward(a.tokens(), a.xp());
    }

    private Double bestBefore(UUID userId, UUID exerciseId) {
        return jdbc.queryForObject("select max(st.weight * (1 + st.reps / 30.0)) from training_sets st join training_sessions se on se.id = st.session_id where se.user_id = ? and st.exercise_id = ?", Double.class, userId, exerciseId);
    }

    @Transactional
    public SessionResult logSession(UUID userId, SessionInput in, Instant now) {
        LocalDate today = today(userId, now), d = day(in.day());
        if (d.isAfter(today)) throw ApiException.badRequest("validation", "Date is in the future");
        if (d.isBefore(today.minusDays(BACKFILL_DAYS))) throw ApiException.badRequest("validation", "Date is too old");
        if (!Set.of("STRENGTH", "BJJ", "OTHER").contains(in.kind())) throw ApiException.badRequest("validation", "Invalid kind");
        if (in.bjjType() != null && !Set.of("TECHNIQUE", "SPARRING", "COMPETITION", "OPEN_MAT").contains(in.bjjType())) throw ApiException.badRequest("validation", "Invalid type");
        if (in.durationMin() != null && (in.durationMin() < 1 || in.durationMin() > 600)) throw ApiException.badRequest("validation", "Invalid duration");
        if (in.routineId() != null) owns("training_routines", in.routineId(), userId);
        List<SetInput> sets = in.sets() == null ? List.of() : in.sets();
        if (sets.size() > MAX_SETS) throw ApiException.badRequest("validation", "Too many sets");
        if (!"STRENGTH".equals(in.kind()) && !sets.isEmpty()) throw ApiException.badRequest("validation", "Only strength sessions have sets");
        for (SetInput st : sets) {
            if (st.reps() == null || st.reps() < 1 || st.reps() > 100 || st.weight() == null || st.weight().signum() < 0 || st.weight().compareTo(java.math.BigDecimal.valueOf(1000)) > 0)
                throw ApiException.badRequest("validation", "Invalid set");
        }
        String notes = in.notes() == null ? "" : in.notes().trim();
        UUID id = jdbc.queryForObject("insert into training_sessions (user_id, day, kind, routine_id, name, duration_min, bjj_type, notes) values (?,?,?,?,?,?,?,?) returning id",
            UUID.class, userId, Date.valueOf(d), in.kind(), in.routineId(), in.name() == null ? "" : in.name().trim().substring(0, Math.min(80, in.name().trim().length())),
            in.durationMin(), "BJJ".equals(in.kind()) ? in.bjjType() : null, notes.substring(0, Math.min(1000, notes.length())));

        if ("BJJ".equals(in.kind()) && in.techniqueIds() != null) {
            if (in.techniqueIds().size() > 30) throw ApiException.badRequest("validation", "Too many techniques");
            for (UUID t : new LinkedHashSet<>(in.techniqueIds())) {
                owns("bjj_techniques", t, userId);
                jdbc.update("insert into bjj_session_techniques (session_id, technique_id) values (?,?)", id, t);
                jdbc.update("update bjj_techniques set drilled_count = drilled_count + 1, last_drilled_on = greatest(coalesce(last_drilled_on, ?), ?) where id = ?", Date.valueOf(d), Date.valueOf(d), t);
            }
        }
        // records are computed against history that existed before this session
        Map<UUID, Double> prior = new LinkedHashMap<>(), best = new LinkedHashMap<>();
        Map<UUID, String> names = new HashMap<>();
        Map<UUID, Integer> counter = new HashMap<>();
        for (SetInput st : sets) {
            UUID e = exerciseId(userId, st.exercise());
            names.put(e, st.exercise().trim());
            prior.computeIfAbsent(e, (k) -> bestBefore(userId, k));
            best.merge(e, TrainingRules.e1rm(st.weight().doubleValue(), st.reps()), Math::max);
            int no = counter.merge(e, 1, Integer::sum);
            jdbc.update("insert into training_sets (session_id, exercise_id, set_no, reps, weight) values (?,?,?,?,?)", id, e, no, st.reps(), st.weight());
        }
        int tokens = 0, xp = 0;
        List<String> records = new ArrayList<>();
        if (!d.isBefore(today.minusDays(1))) {
            // jiu-jitsu sessions raise the jiu-jitsu level; strength and other sessions the gym level
            var base = rewardOnce(userId, "BJJ".equals(in.kind()) ? Module.BJJ : Module.TRAINING, "session:" + id, d, "session:%", MAX_SESSION_REWARDS_PER_DAY, 2, 8, "training.session", today);
            tokens += base.tokens(); xp += base.xp();
            for (var e : best.entrySet()) {
                Double p = prior.get(e.getKey());
                if (!TrainingRules.isRecord(p, e.getValue())) continue;
                var r = rewardOnce(userId, Module.TRAINING, "pr:" + e.getKey() + ":" + e.getValue(), d, "pr:%", MAX_PR_REWARDS_PER_DAY, 3, 12, "training.pr", today);
                if (r.tokens() > 0) { tokens += r.tokens(); xp += r.xp(); records.add(names.get(e.getKey())); }
            }
        }
        return new SessionResult(session(userId, id), new Reward(tokens, xp), records);
    }

    private Session session(UUID userId, UUID id) {
        var sets = jdbc.query("select e.name, st.set_no, st.reps, st.weight from training_sets st join training_exercises e on e.id = st.exercise_id where st.session_id = ? order by e.name, st.set_no",
            (rs, i) -> new SetView(rs.getString(1), rs.getInt(2), rs.getInt(3), rs.getBigDecimal(4)), id);
        return jdbc.query("select * from training_sessions where id = ? and user_id = ?", (rs, i) -> new Session((UUID) rs.getObject("id"), rs.getDate("day").toString(), rs.getString("kind"),
            (UUID) rs.getObject("routine_id"), rs.getString("name"), (Integer) rs.getObject("duration_min"), rs.getString("bjj_type"), rs.getString("notes"), rs.getString("source"), sets), id, userId).get(0);
    }

    @Transactional(readOnly = true)
    public List<Session> sessions(UUID userId, int limit) {
        // two queries for the whole list (sessions, then all their sets), not two per session
        List<Object[]> rows = jdbc.query("select * from training_sessions where user_id = ? order by day desc, created_at desc limit ?", (rs, i) -> new Object[] {
            (UUID) rs.getObject("id"), rs.getDate("day").toString(), rs.getString("kind"), (UUID) rs.getObject("routine_id"), rs.getString("name"),
            (Integer) rs.getObject("duration_min"), rs.getString("bjj_type"), rs.getString("notes"), rs.getString("source") }, userId, Math.max(1, Math.min(100, limit)));
        if (rows.isEmpty()) return List.of();
        Map<UUID, List<SetView>> sets = new HashMap<>();
        UUID[] ids = rows.stream().map((r) -> (UUID) r[0]).toArray(UUID[]::new);
        jdbc.query((con) -> {
            var ps = con.prepareStatement("select st.session_id, e.name, st.set_no, st.reps, st.weight from training_sets st join training_exercises e on e.id = st.exercise_id where st.session_id = any(?) order by e.name, st.set_no");
            ps.setArray(1, con.createArrayOf("uuid", ids));
            return ps;
        }, (rs) -> { sets.computeIfAbsent((UUID) rs.getObject(1), (k) -> new ArrayList<>()).add(new SetView(rs.getString(2), rs.getInt(3), rs.getInt(4), rs.getBigDecimal(5))); });
        return rows.stream().map((r) -> new Session((UUID) r[0], (String) r[1], (String) r[2], (UUID) r[3], (String) r[4], (Integer) r[5], (String) r[6], (String) r[7], (String) r[8],
            sets.getOrDefault((UUID) r[0], List.of()))).toList();
    }

    @Transactional
    public void deleteSession(UUID userId, UUID id) { owns("training_sessions", id, userId); jdbc.update("delete from training_sessions where id = ?", id); }

    /* ---------------- history per exercise ---------------- */
    @Transactional(readOnly = true)
    public History history(UUID userId, UUID exerciseId) {
        owns("training_exercises", exerciseId, userId);
        Exercise ex = exercises(userId).stream().filter((e) -> e.id().equals(exerciseId)).findFirst().orElseThrow();
        var points = jdbc.query("select se.day, max(st.weight * (1 + st.reps / 30.0)) b, max(st.weight) w from training_sets st join training_sessions se on se.id = st.session_id where se.user_id = ? and st.exercise_id = ? group by se.day order by se.day desc limit 30",
            (rs, i) -> new Point(rs.getDate(1).toString(), Math.round(rs.getDouble(2) * 100) / 100.0, rs.getDouble(3)), userId, exerciseId);
        Collections.reverse(points);
        var last = jdbc.query("select e.name, st.set_no, st.reps, st.weight from training_sets st join training_exercises e on e.id = st.exercise_id where st.exercise_id = ? and st.session_id = (select se.id from training_sessions se join training_sets x on x.session_id = se.id where se.user_id = ? and x.exercise_id = ? order by se.day desc, se.created_at desc limit 1) order by st.set_no",
            (rs, i) -> new SetView(rs.getString(1), rs.getInt(2), rs.getInt(3), rs.getBigDecimal(4)), exerciseId, userId, exerciseId);
        return new History(ex, points, last);
    }

    /* ---------------- overview and weekly settlement ---------------- */
    private Map<LocalDate, Integer> daysByWeek(UUID userId, LocalDate from) {
        Map<LocalDate, Integer> m = new HashMap<>();
        jdbc.query("select day from training_sessions where user_id = ? and day >= ? group by day", rs -> {
            m.merge(TrainingRules.weekStart(rs.getDate(1).toLocalDate()), 1, Integer::sum);
        }, userId, Date.valueOf(from));
        return m;
    }

    private LocalDate firstMonday(UUID userId, LocalDate today) {
        Date first = jdbc.queryForObject("select min(day) from training_sessions where user_id = ?", Date.class, userId);
        return first == null ? TrainingRules.weekStart(today) : TrainingRules.weekStart(first.toLocalDate());
    }

    /** The week's bonus goes to the side trained more that week: jiu-jitsu if it had more sessions than everything else. */
    private Module weekModule(UUID userId, LocalDate monday) {
        Integer bjj = jdbc.queryForObject("select count(*) filter (where kind = 'BJJ') - count(*) filter (where kind <> 'BJJ') from training_sessions where user_id = ? and day between ? and ?",
            Integer.class, userId, Date.valueOf(monday), Date.valueOf(monday.plusDays(6)));
        return bjj != null && bjj > 0 ? Module.BJJ : Module.TRAINING;
    }

    /** Pays last week's bonus once if the goal was met, and a bonus on week-streak milestones. */
    @Transactional
    public void settleWeek(UUID userId, LocalDate today) {
        LocalDate lastMonday = TrainingRules.weekStart(today).minusWeeks(1);
        int goal = settings(userId).weeklyGoal();
        Map<LocalDate, Integer> m = daysByWeek(userId, lastMonday.minusWeeks(80));
        if (!TrainingRules.weekMet(m.getOrDefault(lastMonday, 0), goal)) return;
        Module module = weekModule(userId, lastMonday);
        var r = rewardOnce(userId, module, "week:" + lastMonday, today, null, 0, 8, 30, "training.week", today);
        if (r.tokens() == 0) return;
        int streak = TrainingRules.weekStreak(m, goal, lastMonday, firstMonday(userId, today));
        if (TrainingRules.streakMilestone(streak)) rewardOnce(userId, module, "wstreak:" + streak + ":" + lastMonday, today, null, 0, 10, 40, "training.streak." + streak, today);
    }

    @Transactional
    public Overview overview(UUID userId, Instant now) {
        LocalDate today = today(userId, now), monday = TrainingRules.weekStart(today);
        settleWeek(userId, today);
        Settings st = settings(userId);
        Map<LocalDate, Integer> m = daysByWeek(userId, monday.minusWeeks(80));
        Map<LocalDate, Integer> perDay = new HashMap<>();
        jdbc.query("select day, count(*) from training_sessions where user_id = ? and day between ? and ? group by day", rs -> { perDay.put(rs.getDate(1).toLocalDate(), rs.getInt(2)); }, userId, Date.valueOf(monday), Date.valueOf(monday.plusDays(6)));
        List<DayCell> week = new ArrayList<>();
        for (int k = 0; k < 7; k++) { LocalDate d = monday.plusDays(k); week.add(new DayCell(d.toString(), perDay.getOrDefault(d, 0), d.equals(today))); }
        return new Overview(today.toString(), monday.toString(), st, week, m.getOrDefault(monday, 0),
            TrainingRules.weekStreak(m, st.weeklyGoal(), monday, firstMonday(userId, today)), sessions(userId, 15), summary(userId, monday));
    }

    private WeekSummary summary(UUID userId, LocalDate monday) {
        Date from = Date.valueOf(monday), to = Date.valueOf(monday.plusDays(6));
        return jdbc.queryForObject("""
            select coalesce(sum(s.duration_min), 0),
                   (select count(*) from training_sets t join training_sessions x on x.id = t.session_id where x.user_id = ? and x.day between ? and ?),
                   count(*) filter (where s.kind = 'BJJ')
            from training_sessions s where s.user_id = ? and s.day between ? and ?""",
            (rs, i) -> new WeekSummary(rs.getInt(1), rs.getInt(2), rs.getInt(3)), userId, from, to, userId, from, to);
    }

    /* ---------------- closing integration ---------------- */
    /** The closing said "I trained": records a simple session for that day unless one already exists. The closing pays its own reward. */
    @Transactional
    public void markTrainedFromClosing(UUID userId, LocalDate day) {
        Boolean has = jdbc.queryForObject("select exists(select 1 from training_sessions where user_id = ? and day = ?)", Boolean.class, userId, Date.valueOf(day));
        if (Boolean.TRUE.equals(has)) return;
        jdbc.update("insert into training_sessions (user_id, day, kind, source) values (?,?,'OTHER','CLOSING')", userId, Date.valueOf(day));
    }
}
