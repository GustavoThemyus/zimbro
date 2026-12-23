package app.zimbro.prayer;

import app.zimbro.config.ApiException;
import app.zimbro.routine.RoutineService;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The prayer collection in Rotina: prayers, novenas and litanies, what was prayed today, novenas in progress.
 * Praying pays nothing by itself; when it fulfils a linked habit's rule (one prayer, or all of them), the habit is
 * marked done through the routine, which pays as it always does.
 */
@Service
public class PrayerService {
    private final JdbcTemplate jdbc;
    private final RoutineService routine;
    public PrayerService(JdbcTemplate jdbc, RoutineService routine) { this.jdbc = jdbc; this.routine = routine; }

    static final Set<String> KINDS = Set.of("PRAYER", "NOVENA", "LITANY");
    static final int MAX_PRAYERS = 300;

    public record Input(String kind, String name, String purpose, String description, String body, Integer beads, Integer days, String packKey) {}
    public record HabitRef(UUID id, String name) {}
    /** missed: a day went by without praying it; the user picks continue or restart before the next day counts. */
    public record Run(String startedOn, int prayed, int days, int dayNow, boolean missed, String finishedOn) {}
    public record Prayer(UUID id, String kind, String name, String purpose, String description, String body, int beads, int days, String packKey,
                         boolean prayedToday, List<HabitRef> habits, Run novena) {}
    public record Collection(String today, List<Prayer> prayers) {}
    public record PrayResult(Prayer prayer, List<String> habitsDone, RoutineService.Reward reward) {}

    private record RunRow(UUID id, LocalDate started, int prayed, LocalDate last, LocalDate gapOk, LocalDate finished) {}

    /* ---------------- reading ---------------- */
    @Transactional(readOnly = true)
    public Collection list(UUID userId, Instant now) {
        LocalDate today = routine.today(userId, now);
        return new Collection(today.toString(), load(userId, null, today));
    }

    private List<Prayer> load(UUID userId, UUID only, LocalDate today) {
        Set<UUID> prayed = new HashSet<>(jdbc.queryForList("select prayer_id from prayer_logs where user_id = ? and day = ?", UUID.class, userId, Date.valueOf(today)));
        Map<UUID, List<HabitRef>> habits = new HashMap<>();
        jdbc.query("select hp.prayer_id, h.id, h.name from habit_prayers hp join routine_habits h on h.id = hp.habit_id where h.user_id = ? and not h.archived order by h.position",
            rs -> { habits.computeIfAbsent(rs.getObject(1, UUID.class), k -> new ArrayList<>()).add(new HabitRef(rs.getObject(2, UUID.class), rs.getString(3))); }, userId);
        Map<UUID, RunRow> runs = new HashMap<>();
        jdbc.query("select prayer_id, id, started_on, prayed, last_on, gap_ok_on, finished_on from novena_runs r where user_id = ? and (finished_on is null or finished_on = "
                + "(select max(finished_on) from novena_runs x where x.prayer_id = r.prayer_id))", rs -> {
            UUID pid = rs.getObject(1, UUID.class);
            RunRow row = new RunRow(rs.getObject(2, UUID.class), rs.getDate(3).toLocalDate(), rs.getInt(4), d(rs.getDate(5)), d(rs.getDate(6)), d(rs.getDate(7)));
            RunRow had = runs.get(pid);
            if (had == null || had.finished() != null) runs.put(pid, row);   // an open run wins over the last finished one
        }, userId);
        String sql = "select * from prayers where user_id = ?" + (only != null ? " and id = ?" : "") + " order by position, created_at";
        Object[] args = only != null ? new Object[] { userId, only } : new Object[] { userId };
        return jdbc.query(sql, (rs, i) -> {
            UUID id = rs.getObject("id", UUID.class);
            String kind = rs.getString("kind");
            int days = rs.getInt("days");
            Run run = "NOVENA".equals(kind) && runs.containsKey(id) ? run(runs.get(id), days, prayed.contains(id), today) : null;
            return new Prayer(id, kind, rs.getString("name"), rs.getString("purpose"), rs.getString("description"), rs.getString("body"),
                rs.getInt("beads"), days, rs.getString("pack_key"), prayed.contains(id), habits.getOrDefault(id, List.of()), run);
        }, args);
    }
    private static LocalDate d(Date x) { return x == null ? null : x.toLocalDate(); }

    static Run run(RunRow r, int days, boolean prayedToday, LocalDate today) {
        boolean open = r.finished() == null;
        boolean missed = open && missed(r, today);
        int dayNow = r.finished() != null ? r.prayed() : prayedToday ? r.prayed() : Math.min(days, r.prayed() + 1);
        return new Run(r.started().toString(), r.prayed(), days, dayNow, missed, r.finished() == null ? null : r.finished().toString());
    }
    /** A day was skipped since the last one prayed, and the user has not chosen to carry on today. */
    static boolean missed(RunRow r, LocalDate today) {
        return r.last() != null && r.last().isBefore(today.minusDays(1)) && !today.equals(r.gapOk());
    }

    /* ---------------- editing ---------------- */
    private Input valid(Input in) {
        if (in == null || in.kind() == null || !KINDS.contains(in.kind())) throw ApiException.badRequest("validation", "Invalid kind");
        if (in.name() == null || in.name().isBlank() || in.name().trim().length() > 120) throw ApiException.badRequest("validation", "Invalid name");
        if (len(in.purpose()) > 200 || len(in.description()) > 500 || len(in.body()) > 20000) throw ApiException.badRequest("validation", "Text too long");
        int beads = in.beads() == null ? 1 : in.beads();
        if (beads < 1 || beads > 200) throw ApiException.badRequest("validation", "Invalid count");
        int days = in.days() == null ? 9 : in.days();
        if (days < 2 || days > 60) throw ApiException.badRequest("validation", "Invalid days");
        String pack = in.packKey() == null || in.packKey().isBlank() ? null : in.packKey().trim();
        if (pack != null && !pack.matches("[a-z0-9-]{2,40}")) throw ApiException.badRequest("validation", "Invalid pack key");
        return new Input(in.kind(), in.name().trim(), t(in.purpose()), t(in.description()), in.body() == null ? "" : in.body().strip(), beads, days, pack);
    }
    private static int len(String s) { return s == null ? 0 : s.trim().length(); }
    private static String t(String s) { return s == null ? "" : s.trim(); }

    private void owns(UUID userId, UUID id) {
        Integer n = jdbc.queryForObject("select count(*) from prayers where id = ? and user_id = ?", Integer.class, id, userId);
        if (n == null || n == 0) throw ApiException.notFound("prayer", "Prayer not found");
    }
    private Prayer one(UUID userId, UUID id, Instant now) { return load(userId, id, routine.today(userId, now)).get(0); }

    @Transactional
    public Prayer create(UUID userId, Input raw, Instant now) {
        Input in = valid(raw);
        Integer n = jdbc.queryForObject("select count(*) from prayers where user_id = ?", Integer.class, userId);
        if (n != null && n >= MAX_PRAYERS) throw ApiException.conflict("too_many", "Too many prayers");
        if (in.packKey() != null) {
            List<UUID> had = jdbc.queryForList("select id from prayers where user_id = ? and pack_key = ?", UUID.class, userId, in.packKey());
            if (!had.isEmpty()) return one(userId, had.get(0), now);   // adding the pack twice keeps one copy
        }
        UUID id = jdbc.queryForObject("insert into prayers (user_id, kind, name, purpose, description, body, beads, days, pack_key, position) values (?,?,?,?,?,?,?,?,?,"
                + "(select coalesce(max(position), 0) + 1 from prayers where user_id = ?)) returning id",
            UUID.class, userId, in.kind(), in.name(), in.purpose(), in.description(), in.body(), in.beads(), in.days(), in.packKey(), userId);
        return one(userId, id, now);
    }

    @Transactional
    public Prayer update(UUID userId, UUID id, Input raw, Instant now) {
        owns(userId, id);
        Input in = valid(raw);
        jdbc.update("update prayers set kind = ?, name = ?, purpose = ?, description = ?, body = ?, beads = ?, days = ? where id = ?",
            in.kind(), in.name(), in.purpose(), in.description(), in.body(), in.beads(), in.days(), id);
        if (!"NOVENA".equals(in.kind())) jdbc.update("delete from novena_runs where prayer_id = ?", id);
        return one(userId, id, now);
    }

    @Transactional
    public void delete(UUID userId, UUID id) {
        owns(userId, id);
        jdbc.update("delete from prayers where id = ?", id);
    }

    @Transactional
    public Collection reorder(UUID userId, List<UUID> ids, Instant now) {
        if (ids == null || ids.isEmpty() || new HashSet<>(ids).size() != ids.size()) throw ApiException.badRequest("validation", "Invalid order");
        for (UUID id : ids) owns(userId, id);
        for (int i = 0; i < ids.size(); i++) jdbc.update("update prayers set position = ? where id = ?", i + 1, ids.get(i));
        return list(userId, now);
    }

    /* ---------------- praying ---------------- */
    private Optional<RunRow> open(UUID prayerId) {
        return jdbc.query("select id, started_on, prayed, last_on, gap_ok_on, finished_on from novena_runs where prayer_id = ? and finished_on is null",
            (rs, i) -> new RunRow(rs.getObject(1, UUID.class), rs.getDate(2).toLocalDate(), rs.getInt(3), d(rs.getDate(4)), d(rs.getDate(5)), d(rs.getDate(6))), prayerId).stream().findFirst();
    }

    /** on: prayed today (a novena counts its next day); off: takes today's back. A linked habit is completed, never undone here. */
    @Transactional
    public PrayResult pray(UUID userId, UUID id, boolean on, Instant now) {
        owns(userId, id);
        LocalDate today = routine.today(userId, now);
        String kind = jdbc.queryForObject("select kind from prayers where id = ?", String.class, id);
        int days = jdbc.queryForObject("select days from prayers where id = ?", Integer.class, id);
        boolean already = !jdbc.queryForList("select 1 from prayer_logs where prayer_id = ? and day = ?", Integer.class, id, Date.valueOf(today)).isEmpty();
        List<String> done = new ArrayList<>();
        int tokens = 0, xp = 0;
        if (on && !already) {
            if ("NOVENA".equals(kind)) {
                RunRow r = open(id).orElse(null);
                if (r != null && missed(r, today)) throw ApiException.conflict("novena_gap", "A day was missed: continue or restart first");
                if (r == null) {
                    jdbc.update("insert into novena_runs (prayer_id, user_id, started_on, prayed, last_on) values (?, ?, ?, 1, ?)", id, userId, Date.valueOf(today), Date.valueOf(today));
                    if (days <= 1) jdbc.update("update novena_runs set finished_on = ? where prayer_id = ? and finished_on is null", Date.valueOf(today), id);
                } else {
                    int next = r.prayed() + 1;
                    jdbc.update("update novena_runs set prayed = ?, last_on = ?, finished_on = ? where id = ?", next, Date.valueOf(today), next >= days ? Date.valueOf(today) : null, r.id());
                }
            }
            jdbc.update("insert into prayer_logs (prayer_id, user_id, day) values (?, ?, ?) on conflict do nothing", id, userId, Date.valueOf(today));
            // habits this prayer completes today, by each habit's rule
            List<Map<String, Object>> linked = jdbc.queryForList("select h.id, h.name, h.prayer_rule from habit_prayers hp join routine_habits h on h.id = hp.habit_id "
                + "where hp.prayer_id = ? and h.user_id = ? and not h.archived", id, userId);
            for (Map<String, Object> h : linked) {
                UUID hid = (UUID) h.get("id");
                String status = jdbc.query("select status from routine_habit_logs where habit_id = ? and day = ?", (rs, i) -> rs.getString(1), hid, Date.valueOf(today)).stream().findFirst().orElse(null);
                if ("DONE".equals(status)) continue;
                if ("ALL".equals(h.get("prayer_rule"))) {
                    Integer missing = jdbc.queryForObject("select count(*) from habit_prayers hp where hp.habit_id = ? and not exists "
                        + "(select 1 from prayer_logs l where l.prayer_id = hp.prayer_id and l.day = ?)", Integer.class, hid, Date.valueOf(today));
                    if (missing != null && missing > 0) continue;
                }
                var r = routine.check(userId, hid, today, "DONE", now);
                tokens += r.reward().tokens(); xp += r.reward().xp();
                done.add((String) h.get("name"));
            }
        } else if (!on && already) {
            jdbc.update("delete from prayer_logs where prayer_id = ? and day = ?", id, Date.valueOf(today));
            if ("NOVENA".equals(kind)) {
                // today's day of the novena goes back (also when it had just finished)
                jdbc.query("select id, prayed from novena_runs where prayer_id = ? and last_on = ? order by finished_on nulls first limit 1", rs -> {
                    UUID rid = rs.getObject(1, UUID.class);
                    int left = rs.getInt(2) - 1;
                    if (left <= 0) jdbc.update("delete from novena_runs where id = ?", rid);
                    else jdbc.update("update novena_runs set prayed = ?, finished_on = null, last_on = (select max(day) from prayer_logs where prayer_id = ? and day < ?) where id = ?",
                        left, id, Date.valueOf(today), rid);
                }, id, Date.valueOf(today));
            }
        }
        return new PrayResult(one(userId, id, now), done, new RoutineService.Reward(tokens, xp));
    }

    /** After a missed day: carry on (the next prayed day is the next of the novena) or start again from day 1. Also: stop it. */
    @Transactional
    public Prayer novena(UUID userId, UUID id, String action, Instant now) {
        owns(userId, id);
        LocalDate today = routine.today(userId, now);
        RunRow r = open(id).orElseThrow(() -> ApiException.notFound("novena", "No novena in progress"));
        switch (action == null ? "" : action) {
            case "continue" -> jdbc.update("update novena_runs set gap_ok_on = ? where id = ?", Date.valueOf(today), r.id());
            case "restart" -> {
                jdbc.update("delete from novena_runs where id = ?", r.id());
                jdbc.update("delete from prayer_logs where prayer_id = ? and day = ?", id, Date.valueOf(today));
            }
            case "stop" -> jdbc.update("delete from novena_runs where id = ?", r.id());
            default -> throw ApiException.badRequest("validation", "Invalid action");
        }
        return one(userId, id, now);
    }
}
