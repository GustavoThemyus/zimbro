package app.zimbro.goals;

import app.zimbro.calendar.DayCalendar;
import app.zimbro.config.ApiException;
import app.zimbro.finance.FinanceService;
import app.zimbro.gamification.GamificationService;
import app.zimbro.gamification.Module;
import app.zimbro.pictures.GoalPictureStore;
import app.zimbro.routine.RoutineService;
import app.zimbro.routine.RoutineService.HabitSummary;
import app.zimbro.settings.UserSettings;
import app.zimbro.settings.UserSettingsRepository;
import java.math.BigDecimal;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Personal and professional goals. Progress is either a list of steps to tick or a number moved toward a target;
 * a goal may lean on habits, whose streak it shows (they never tick steps by themselves). Ticking pays a little,
 * reaching pays once; unticking takes back exactly what was paid. Rewards count as SYSTEM, so module levels and the
 * balance radar stay as they are.
 */
@Service
public class GoalService {
    private final JdbcTemplate jdbc;
    private final UserSettingsRepository settings;
    private final GamificationService gamification;
    private final GoalPictureStore pictures;
    private final RoutineService routine;
    private final OvershootBonus overshoot;
    private final FinanceService finance;

    public GoalService(JdbcTemplate jdbc, UserSettingsRepository settings, GamificationService gamification, GoalPictureStore pictures, RoutineService routine,
                       OvershootBonus overshoot, FinanceService finance) {
        this.overshoot = overshoot; this.finance = finance;
        this.jdbc = jdbc; this.settings = settings; this.gamification = gamification; this.pictures = pictures; this.routine = routine;
    }

    /* ---------------- DTOs ---------------- */
    public record Step(UUID id, String title, int position, String doneOn) {}
    /** Which parts track the goal: a list of steps, a number toward a target, money saved (a Finance savings goal). */
    public record Parts(boolean steps, boolean number, boolean money) {}
    /** Parts as sent: a part left out is off. */
    public record PartsInput(Boolean steps, Boolean number, Boolean money) {
        Parts parts() { return new Parts(Boolean.TRUE.equals(steps), Boolean.TRUE.equals(number), Boolean.TRUE.equals(money)); }
    }
    /** The money part, read from its Finance savings goal. */
    public record Money(UUID goalId, String currency, BigDecimal target, BigDecimal saved, String completedOn) {}
    /** area: the first of `areas` (kept for older screens). mode: STEPS or NUMBER when that part is on (older screens), else null. */
    public record Goal(UUID id, String area, List<String> areas, String name, String why, String mode, Parts parts, BigDecimal target, BigDecimal current, String unit,
                       String deadline, String completedOn, String image, int imageFocus, long imageVersion, int position,
                       List<Step> steps, List<HabitSummary> habits, Money money, String createdOn, int bonusTokens, int bonusXp) {}
    public record MoneyInput(String currency, BigDecimal target) {}
    /**
     * areas (1..4) or, for older screens, area. parts or, for older screens, mode (STEPS/NUMBER); on an edit both null keep the parts.
     * steps: titles of the first steps (creating, steps part on). money: currency and target when the money part is turned on (target also changes it).
     */
    public record GoalInput(String area, List<String> areas, String name, String why, String mode, PartsInput parts, BigDecimal target, String unit, String deadline,
                            String image, Integer imageFocus, List<String> steps, MoneyInput money) {}
    public record Reward(int tokens, int xp) {}
    /** reached: the goal became reached with this change; reopened: it stopped being reached. */
    public record Change(Goal goal, Reward reward, boolean reached, boolean reopened) {}
    public record Picture(String mime, byte[] bytes) {}

    /* ---------------- helpers ---------------- */
    private LocalDate today(UUID userId, Instant now) {
        UserSettings u = settings.findById(userId).orElseThrow(() -> ApiException.notFound("no_settings", "No settings"));
        return DayCalendar.today(now, ZoneId.of(u.getTimezone()), u.getDayStartTime());
    }
    private void owns(UUID goalId, UUID userId) {
        Integer n = jdbc.queryForObject("select count(*) from life_goals where id = ? and user_id = ?", Integer.class, goalId, userId);
        if (n == null || n == 0) throw ApiException.notFound("not_found", "Not found");
    }
    /** The goal a step belongs to, when the step is this user's. */
    private UUID goalOfStep(UUID stepId, UUID userId) {
        var l = jdbc.query("select s.goal_id from life_goal_steps s join life_goals g on g.id = s.goal_id where s.id = ? and g.user_id = ?",
            (rs, i) -> (UUID) rs.getObject(1), stepId, userId);
        if (l.isEmpty()) throw ApiException.notFound("not_found", "Not found");
        return l.get(0);
    }
    private static String text(String v, int max, boolean required, String field) {
        if (v == null || v.isBlank()) { if (required) throw ApiException.badRequest("validation", "Invalid " + field); return null; }
        if (v.trim().length() > max) throw ApiException.badRequest("validation", "Invalid " + field);
        return v.trim();
    }
    private static LocalDate date(String v) {
        if (v == null || v.isBlank()) return null;
        try { return LocalDate.parse(v); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid deadline"); }
    }
    private static BigDecimal number(BigDecimal v, String field, boolean positive) {
        if (!GoalRules.validNumber(v) || (positive && v.signum() == 0)) throw ApiException.badRequest("validation", "Invalid " + field);
        return v;
    }

    private static List<String> areasOf(GoalInput in) {
        List<String> a = in.areas() != null ? in.areas().stream().filter(Objects::nonNull).distinct().toList() : in.area() == null ? List.of() : List.of(in.area());
        if (a.isEmpty() || a.size() > GoalRules.AREAS_MAX || !GoalRules.AREAS.containsAll(a)) throw ApiException.badRequest("validation", "Invalid area");
        return a;
    }
    /** The parts asked for; null when the input names none (an edit then keeps them). At least one must be on. */
    private static Parts partsOf(GoalInput in) {
        Parts p = in.parts() == null ? null : in.parts().parts();
        if (p == null && in.mode() != null) {
            if (!GoalRules.MODES.contains(in.mode())) throw ApiException.badRequest("validation", "Invalid mode");
            p = new Parts("STEPS".equals(in.mode()), "NUMBER".equals(in.mode()), false);
        }
        if (p != null && !p.steps() && !p.number() && !p.money()) throw ApiException.badRequest("validation", "Pick at least one way to track the goal");
        return p;
    }
    private java.sql.Array areasArray(List<String> a) {
        return jdbc.execute((java.sql.Connection c) -> c.createArrayOf("varchar", a.toArray()));
    }
    private Parts partsNow(UUID goalId) {
        return jdbc.queryForObject("select has_steps, has_number, money_goal_id is not null from life_goals where id = ?",
            (rs, i) -> new Parts(rs.getBoolean(1), rs.getBoolean(2), rs.getBoolean(3)), goalId);
    }
    private UUID createMoney(UUID userId, String name, MoneyInput m, LocalDate deadline) {
        if (m == null) throw ApiException.badRequest("validation", "Say how much money and in which currency");
        return finance.createGoal(userId, new FinanceService.GoalInput(name, m.currency(), m.target(), deadline == null ? null : deadline.toString(), null, null)).id();
    }

    /**
     * Keeps goals and Finance savings goals in step: a savings goal made in Finance shows up here too (financial area, its picture);
     * a goal left with no part (its savings goal was deleted in Finance) goes; a goal whose money part was reached or reopened in Finance settles.
     */
    private void sync(UUID userId, LocalDate today) {
        jdbc.update("""
            insert into life_goals (user_id, area, areas, name, deadline, completed_on, image, image_focus, image_version, money_goal_id, position, created_at)
            select f.user_id, 'FINANCIAL', array['FINANCIAL']::varchar(12)[], f.name, f.deadline, f.completed_on, f.image, f.image_focus, f.image_version, f.id,
                   (select coalesce(max(l.position) + 1, 0) from life_goals l where l.user_id = f.user_id), f.created_at
            from finance_goals f where f.user_id = ? and not exists (select 1 from life_goals l where l.money_goal_id = f.id)""", userId);
        jdbc.update("""
            insert into life_goal_images (goal_id, mime, bytes)
            select l.id, i.mime, i.bytes from life_goals l join finance_goal_images i on i.goal_id = l.money_goal_id
            where l.user_id = ? and l.image = 'custom' and not exists (select 1 from life_goal_images x where x.goal_id = l.id)""", userId);
        jdbc.update("delete from life_goals where user_id = ? and not has_steps and not has_number and money_goal_id is null", userId);
        for (UUID id : jdbc.queryForList("""
                select l.id from life_goals l join finance_goals f on f.id = l.money_goal_id
                where l.user_id = ? and (f.completed_on is null) <> (l.completed_on is null)""", UUID.class, userId))
            settleState(userId, id, new Reward(0, 0), today);
    }

    /* ---------------- reading ---------------- */
    @Transactional
    public List<Goal> goals(UUID userId, Instant now) {
        sync(userId, today(userId, now));
        return list(userId, now);
    }

    private List<Goal> list(UUID userId, Instant now) {
        ZoneId zone = ZoneId.of(settings.findById(userId).orElseThrow().getTimezone());
        Map<UUID, List<Step>> steps = new HashMap<>();
        jdbc.query("select s.* from life_goal_steps s join life_goals g on g.id = s.goal_id where g.user_id = ? order by s.position, s.id", rs -> {
            Date d = rs.getDate("done_on");
            steps.computeIfAbsent((UUID) rs.getObject("goal_id"), k -> new ArrayList<>())
                .add(new Step((UUID) rs.getObject("id"), rs.getString("title"), rs.getInt("position"), d == null ? null : d.toLocalDate().toString()));
        }, userId);
        Map<UUID, List<UUID>> links = new LinkedHashMap<>();
        jdbc.query("select l.goal_id, l.habit_id from life_goal_habits l join life_goals g on g.id = l.goal_id where g.user_id = ?",
            rs -> { links.computeIfAbsent((UUID) rs.getObject(1), k -> new ArrayList<>()).add((UUID) rs.getObject(2)); }, userId);
        Set<UUID> allHabits = new LinkedHashSet<>();
        links.values().forEach(allHabits::addAll);
        Map<UUID, HabitSummary> summaries = new HashMap<>();
        for (HabitSummary h : routine.habitSummaries(userId, allHabits, now)) summaries.put(h.id(), h);
        Map<UUID, OvershootBonus.Paid> bonus = overshoot.paid(userId, OvershootBonus.LIFE);
        return jdbc.query("""
            select l.*, f.currency as m_currency, f.target as m_target, f.saved as m_saved, f.completed_on as m_completed
            from life_goals l left join finance_goals f on f.id = l.money_goal_id where l.user_id = ? order by l.completed_on nulls first, l.position, l.created_at""", (rs, i) -> {
            UUID id = (UUID) rs.getObject("id");
            Date dl = rs.getDate("deadline"), co = rs.getDate("completed_on");
            List<HabitSummary> hs = links.getOrDefault(id, List.of()).stream().map(summaries::get).filter(Objects::nonNull).toList();
            Parts parts = new Parts(rs.getBoolean("has_steps"), rs.getBoolean("has_number"), rs.getObject("money_goal_id") != null);
            Date mc = rs.getDate("m_completed");
            Money money = parts.money() ? new Money((UUID) rs.getObject("money_goal_id"), rs.getString("m_currency"), rs.getBigDecimal("m_target").setScale(2, java.math.RoundingMode.HALF_EVEN),
                rs.getBigDecimal("m_saved").setScale(2, java.math.RoundingMode.HALF_EVEN), mc == null ? null : mc.toLocalDate().toString()) : null;
            List<String> areas = List.of((String[]) rs.getArray("areas").getArray());
            return new Goal(id, areas.isEmpty() ? rs.getString("area") : areas.get(0), areas.isEmpty() ? List.of(rs.getString("area")) : areas, rs.getString("name"), rs.getString("why"),
                parts.steps() ? "STEPS" : parts.number() ? "NUMBER" : null, parts, rs.getBigDecimal("target"),
                rs.getBigDecimal("current"), rs.getString("unit"), dl == null ? null : dl.toLocalDate().toString(), co == null ? null : co.toLocalDate().toString(),
                rs.getString("image"), rs.getInt("image_focus"), rs.getLong("image_version"), rs.getInt("position"), steps.getOrDefault(id, List.of()), hs, money,
                rs.getTimestamp("created_at").toInstant().atZone(zone).toLocalDate().toString(),
                bonus.getOrDefault(id, new OvershootBonus.Paid(0, 0)).tokens(), bonus.getOrDefault(id, new OvershootBonus.Paid(0, 0)).xp());
        }, userId);
    }

    private Goal one(UUID userId, UUID id, Instant now) {
        return list(userId, now).stream().filter((g) -> g.id().equals(id)).findFirst().orElseThrow(() -> ApiException.notFound("not_found", "Not found"));
    }

    /* ---------------- writing ---------------- */
    @Transactional
    public Goal create(UUID userId, GoalInput in, Instant now) {
        List<String> areas = areasOf(in);
        Parts parts = partsOf(in);
        if (parts == null) throw ApiException.badRequest("validation", "Pick at least one way to track the goal");
        BigDecimal target = parts.number() ? number(in.target(), "target", true) : null;
        List<String> first = in.steps() == null ? List.of() : in.steps().stream().filter((s) -> s != null && !s.isBlank()).toList();
        if (!parts.steps() && !first.isEmpty()) throw ApiException.badRequest("validation", "This goal has no steps");
        if (first.size() > GoalRules.STEPS_MAX) throw ApiException.badRequest("validation", "Too many steps");
        String name = text(in.name(), GoalRules.NAME_MAX, true, "name");
        LocalDate dl = date(in.deadline());
        Integer pos = jdbc.queryForObject("select coalesce(max(position) + 1, 0) from life_goals where user_id = ?", Integer.class, userId);
        UUID id = jdbc.queryForObject("insert into life_goals (user_id, area, areas, name, why, mode, has_steps, has_number, target, unit, deadline, position) values (?,?,?,?,?,?,?,?,?,?,?,?) returning id", UUID.class,
            userId, areas.get(0), areasArray(areas), name, text(in.why(), GoalRules.WHY_MAX, false, "why"), parts.steps() ? "STEPS" : parts.number() ? "NUMBER" : null,
            parts.steps(), parts.number(), target, parts.number() ? text(in.unit(), GoalRules.UNIT_MAX, false, "unit") : null, dl == null ? null : Date.valueOf(dl), pos);
        for (int i = 0; i < first.size(); i++)
            jdbc.update("insert into life_goal_steps (goal_id, title, position) values (?,?,?)", id, text(first.get(i), GoalRules.STEP_MAX, true, "step"), i);
        if (parts.money()) jdbc.update("update life_goals set money_goal_id = ? where id = ?", createMoney(userId, name, in.money(), dl), id);
        pictures.apply(GoalPictureStore.Kind.LIFE, id, in.image(), in.imageFocus());
        return one(userId, id, now);
    }

    /**
     * Areas, name, why, deadline, the picture and the parts can change. Turning the number on needs a target; turning money on needs
     * a currency and target (a new savings goal); turning money off leaves the savings goal as a goal of its own, nothing is lost.
     */
    @Transactional
    public Change update(UUID userId, UUID id, GoalInput in, Instant now) {
        owns(id, userId);
        List<String> areas = areasOf(in);
        Parts before = partsNow(id);
        Parts parts = partsOf(in);
        if (parts == null) parts = before;
        String name = text(in.name(), GoalRules.NAME_MAX, true, "name");
        LocalDate dl = date(in.deadline());
        jdbc.update("update life_goals set area = ?, areas = ?, name = ?, why = ?, deadline = ?, has_steps = ?, has_number = ?, mode = ? where id = ?", areas.get(0), areasArray(areas),
            name, text(in.why(), GoalRules.WHY_MAX, false, "why"), dl == null ? null : Date.valueOf(dl), parts.steps(), parts.number(),
            parts.steps() ? "STEPS" : parts.number() ? "NUMBER" : null, id);
        if (parts.number()) {
            BigDecimal t = in.target() == null && before.number() ? jdbc.queryForObject("select target from life_goals where id = ?", BigDecimal.class, id) : number(in.target(), "target", true);
            jdbc.update("update life_goals set target = ?, unit = ? where id = ?", t, text(in.unit(), GoalRules.UNIT_MAX, false, "unit"), id);
        }
        UUID moneyId = jdbc.queryForObject("select money_goal_id from life_goals where id = ?", UUID.class, id);
        if (parts.money() && moneyId == null) jdbc.update("update life_goals set money_goal_id = ? where id = ?", createMoney(userId, name, in.money(), dl), id);
        else if (parts.money()) {
            // the savings goal follows the goal's name and deadline; its target changes when one is sent
            BigDecimal t = in.money() != null && in.money().target() != null ? in.money().target() : jdbc.queryForObject("select target from finance_goals where id = ?", BigDecimal.class, moneyId);
            finance.updateGoal(userId, moneyId, new FinanceService.GoalInput(name, null, t, dl == null ? null : dl.toString(), null, null));
        } else if (moneyId != null) jdbc.update("update life_goals set money_goal_id = null where id = ?", id);
        pictures.apply(GoalPictureStore.Kind.LIFE, id, in.image(), in.imageFocus());
        Change c = settle(userId, id, new Reward(0, 0), now);
        // a money part turned off becomes a goal of its own right away
        if (!parts.money() && moneyId != null) sync(userId, today(userId, now));
        return c;
    }

    @Transactional
    public void delete(UUID userId, UUID id) {
        owns(id, userId);
        // the money part goes with it (else it would come back as a goal of its own)
        UUID moneyId = jdbc.queryForObject("select money_goal_id from life_goals where id = ?", UUID.class, id);
        jdbc.update("delete from life_goals where id = ?", id);
        if (moneyId != null) finance.deleteGoal(userId, moneyId);
    }

    /* ---------------- steps ---------------- */
    @Transactional
    public Change addStep(UUID userId, UUID goalId, String title, Instant now) {
        owns(goalId, userId);
        if (!partsNow(goalId).steps()) throw ApiException.badRequest("validation", "This goal has no steps");
        Integer n = jdbc.queryForObject("select count(*) from life_goal_steps where goal_id = ?", Integer.class, goalId);
        if (n != null && n >= GoalRules.STEPS_MAX) throw ApiException.badRequest("validation", "Too many steps");
        Integer pos = jdbc.queryForObject("select coalesce(max(position) + 1, 0) from life_goal_steps where goal_id = ?", Integer.class, goalId);
        jdbc.update("insert into life_goal_steps (goal_id, title, position) values (?,?,?)", goalId, text(title, GoalRules.STEP_MAX, true, "step"), pos);
        return settle(userId, goalId, new Reward(0, 0), now);
    }

    @Transactional
    public Goal renameStep(UUID userId, UUID stepId, String title, Instant now) {
        UUID goalId = goalOfStep(stepId, userId);
        jdbc.update("update life_goal_steps set title = ? where id = ?", text(title, GoalRules.STEP_MAX, true, "step"), stepId);
        return one(userId, goalId, now);
    }

    /** Removing a ticked step takes back what ticking it paid. */
    @Transactional
    public Change deleteStep(UUID userId, UUID stepId, Instant now) {
        UUID goalId = goalOfStep(stepId, userId);
        LocalDate today = today(userId, now);
        Reward back = revokeKey(userId, "step:" + stepId, "goals.step", today);
        jdbc.update("delete from life_goal_steps where id = ?", stepId);
        return settle(userId, goalId, back, now);
    }

    @Transactional
    public Goal reorderSteps(UUID userId, UUID goalId, List<UUID> ids, Instant now) {
        owns(goalId, userId);
        Set<UUID> mine = new HashSet<>(jdbc.query("select id from life_goal_steps where goal_id = ?", (rs, i) -> (UUID) rs.getObject(1), goalId));
        if (ids == null || ids.size() != mine.size() || !mine.equals(new HashSet<>(ids))) throw ApiException.badRequest("validation", "Send every step once");
        for (int i = 0; i < ids.size(); i++) jdbc.update("update life_goal_steps set position = ? where id = ?", i, ids.get(i));
        return one(userId, goalId, now);
    }

    @Transactional
    public Change checkStep(UUID userId, UUID stepId, boolean done, Instant now) {
        UUID goalId = goalOfStep(stepId, userId);
        LocalDate today = today(userId, now);
        Reward r;
        if (done) {
            if (jdbc.update("update life_goal_steps set done_on = ? where id = ? and done_on is null", Date.valueOf(today), stepId) == 0) return settle(userId, goalId, new Reward(0, 0), now);
            r = rewardOnce(userId, "step:" + stepId, today, "step:%", GoalRules.STEPS_PER_DAY, GoalRules.STEP_TOKENS, GoalRules.STEP_XP, "goals.step", today);
        } else {
            if (jdbc.update("update life_goal_steps set done_on = null where id = ? and done_on is not null", stepId) == 0) return settle(userId, goalId, new Reward(0, 0), now);
            r = revokeKey(userId, "step:" + stepId, "goals.step", today);
        }
        return settle(userId, goalId, r, now);
    }

    /* ---------------- number ---------------- */
    /** Moving a number goal forward pays a little once per goal per day (a few goals a day at most); moving back pays nothing back. */
    @Transactional
    public Change progress(UUID userId, UUID goalId, BigDecimal current, Instant now) {
        owns(goalId, userId);
        if (!partsNow(goalId).number()) throw ApiException.badRequest("validation", "This goal has no number");
        number(current, "value", false);
        BigDecimal before = jdbc.queryForObject("select current from life_goals where id = ?", BigDecimal.class, goalId);
        jdbc.update("update life_goals set current = ? where id = ?", current, goalId);
        LocalDate today = today(userId, now);
        Reward r = before != null && current.compareTo(before) > 0
            ? rewardOnce(userId, "progress:" + goalId + ":" + today, today, "progress:%", GoalRules.PROGRESS_PER_DAY, GoalRules.PROGRESS_TOKENS, GoalRules.PROGRESS_XP, "goals.progress", today)
            : new Reward(0, 0);
        return settle(userId, goalId, r, now);
    }

    /* ---------------- habits ---------------- */
    @Transactional
    public Goal linkHabits(UUID userId, UUID goalId, List<UUID> ids, Instant now) {
        owns(goalId, userId);
        List<UUID> list = ids == null ? List.of() : new ArrayList<>(new LinkedHashSet<>(ids));
        if (list.size() > GoalRules.HABITS_MAX) throw ApiException.badRequest("validation", "Too many habits");
        for (UUID h : list) {
            Integer n = jdbc.queryForObject("select count(*) from routine_habits where id = ? and user_id = ?", Integer.class, h, userId);
            if (n == null || n == 0) throw ApiException.notFound("not_found", "Habit not found");
        }
        jdbc.update("delete from life_goal_habits where goal_id = ?", goalId);
        for (UUID h : list) jdbc.update("insert into life_goal_habits (goal_id, habit_id) values (?,?)", goalId, h);
        return one(userId, goalId, now);
    }

    /* ---------------- picture ---------------- */
    @Transactional
    public Goal uploadImage(UUID userId, UUID goalId, byte[] bytes, Instant now) {
        owns(goalId, userId);
        pictures.upload(GoalPictureStore.Kind.LIFE, goalId, bytes);
        return one(userId, goalId, now);
    }

    @Transactional(readOnly = true)
    public Picture image(UUID userId, UUID goalId) {
        owns(goalId, userId);
        var p = pictures.load(GoalPictureStore.Kind.LIFE, goalId);
        return new Picture(p.mime(), p.bytes());
    }

    /* ---------------- reaching ---------------- */
    /**
     * After any change: a goal that is now reached gets its day and its one-off reward; one that no longer is
     * reopens and gives that reward back. `r` is what the change itself paid, added to the answer.
     */
    private Change settle(UUID userId, UUID goalId, Reward r, Instant now) {
        boolean[] what = new boolean[2];
        r = settleState(userId, goalId, r, today(userId, now), what);
        return new Change(one(userId, goalId, now), r, what[0], what[1]);
    }

    private Reward settleState(UUID userId, UUID goalId, Reward r, LocalDate today) { return settleState(userId, goalId, r, today, new boolean[2]); }

    /** what[0]: became reached; what[1]: reopened. Reaching pays once unless money is the only part (Finance pays for that one). */
    private Reward settleState(UUID userId, UUID goalId, Reward r, LocalDate today, boolean[] what) {
        var row = jdbc.queryForMap("""
            select l.has_steps, l.has_number, l.current, l.target, l.completed_on, l.deadline, l.money_goal_id, f.completed_on as m_completed
            from life_goals l left join finance_goals f on f.id = l.money_goal_id where l.id = ?""", goalId);
        boolean steps = (Boolean) row.get("has_steps"), num = (Boolean) row.get("has_number"), money = row.get("money_goal_id") != null;
        int[] dt = jdbc.queryForObject("select count(*) filter (where done_on is not null), count(*) from life_goal_steps where goal_id = ?",
            (rs, i) -> new int[] { rs.getInt(1), rs.getInt(2) }, goalId);
        boolean reached = GoalRules.reachedAll(steps, dt[0], dt[1], num, (BigDecimal) row.get("current"), (BigDecimal) row.get("target"), money, row.get("m_completed") != null);
        boolean was = row.get("completed_on") != null;
        boolean pays = steps || num;
        if (reached && !was) {
            jdbc.update("update life_goals set completed_on = ? where id = ?", Date.valueOf(today), goalId);
            if (pays) r = plus(r, rewardOnce(userId, "goal:" + goalId, today, null, 0, GoalRules.DONE_TOKENS, GoalRules.DONE_XP, "goals.completed", today));
            what[0] = true;
        } else if (!reached && was) {
            jdbc.update("update life_goals set completed_on = null where id = ?", goalId);
            r = plus(r, revokeKey(userId, "goal:" + goalId, "goals.completed", today));
            what[1] = true;
        }
        // past the target before the deadline: a bonus in proportion to how far past (the number part only)
        if (num) {
            Date dl = (Date) row.get("deadline");
            var b = overshoot.settle(userId, OvershootBonus.LIFE, goalId, (BigDecimal) row.get("current"), (BigDecimal) row.get("target"),
                dl == null ? null : dl.toLocalDate(), today, Module.SYSTEM, GoalRules.DONE_TOKENS, GoalRules.DONE_XP, "goals.overshoot");
            r = plus(r, new Reward(b.tokens(), b.xp()));
        }
        return r;
    }

    private static Reward plus(Reward a, Reward b) { return new Reward(a.tokens() + b.tokens(), a.xp() + b.xp()); }

    /** Pays once per key; a cap per day (by key pattern) stops farming. */
    private Reward rewardOnce(UUID userId, String key, LocalDate day, String capPattern, int cap, int tokens, int xp, String reason, LocalDate today) {
        if (capPattern != null) {
            Integer n = jdbc.queryForObject("select count(*) from life_goal_reward where user_id = ? and key like ? and day = ?", Integer.class, userId, capPattern, Date.valueOf(day));
            if (n != null && n >= cap) return new Reward(0, 0);
        }
        if (jdbc.update("insert into life_goal_reward (user_id, key, day, tokens, xp) values (?,?,?,0,0) on conflict do nothing", userId, key, Date.valueOf(day)) == 0) return new Reward(0, 0);
        var a = gamification.award(userId, Module.SYSTEM, tokens, xp, reason, today);
        jdbc.update("update life_goal_reward set tokens = ?, xp = ? where user_id = ? and key = ?", a.tokens(), a.xp(), userId, key);
        return new Reward(a.tokens(), a.xp());
    }

    /** Takes back exactly what a key paid and frees it, so doing the thing again pays again (once). */
    private Reward revokeKey(UUID userId, String key, String reason, LocalDate today) {
        var row = jdbc.query("select tokens, xp from life_goal_reward where user_id = ? and key = ?", (rs, i) -> new int[] { rs.getInt(1), rs.getInt(2) }, userId, key);
        if (row.isEmpty()) return new Reward(0, 0);
        jdbc.update("delete from life_goal_reward where user_id = ? and key = ?", userId, key);
        if (row.get(0)[0] == 0 && row.get(0)[1] == 0) return new Reward(0, 0);
        var r = gamification.revoke(userId, Module.SYSTEM, row.get(0)[0], row.get(0)[1], reason, today);
        return new Reward(r.tokens(), r.xp());
    }
}
