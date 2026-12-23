package app.zimbro.routine;

import app.zimbro.calendar.DayCalendar;
import app.zimbro.config.ApiException;
import java.sql.Date;
import java.sql.Time;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AppointmentService {
    private final JdbcTemplate jdbc;
    private final RoutineService routine;

    public AppointmentService(JdbcTemplate jdbc, RoutineService routine) { this.jdbc = jdbc; this.routine = routine; }

    public record Input(String title, String description, String notes, String location, String priority, String startOn, String time,
                        String repeatWeekdays, Integer remindMinutes) {}
    public record Appointment(UUID id, String title, String description, String notes, String location, String priority, String startOn,
                              String time, String repeatWeekdays, Integer remindMinutes, String doneOn, String nextOn, boolean today, boolean overdue) {}
    public record Result(Appointment appointment, RoutineService.Reward reward) {}

    private record Row(UUID id, String title, String description, String notes, String location, String priority, LocalDate start, LocalTime time,
                       String repeat, Integer remind, LocalDate done) {}

    private static final String COLS = "id, title, description, notes, location, priority, start_on, at_time, repeat_weekdays, remind_minutes, done_on";
    private static Row map(java.sql.ResultSet rs) throws java.sql.SQLException {
        Time t = rs.getTime(8); Date d = rs.getDate(11);
        int rm = rs.getInt(10);
        Integer remind = rs.wasNull() ? null : rm; // read right away: wasNull() refers to the last column read
        return new Row(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5), rs.getString(6),
            rs.getDate(7).toLocalDate(), t == null ? null : t.toLocalTime(), rs.getString(9), remind, d == null ? null : d.toLocalDate());
    }
    private static Appointment dto(Row r, LocalDate today) {
        LocalDate next = AppointmentRules.next(r.start(), r.repeat(), r.done(), today);
        return new Appointment(r.id(), r.title(), r.description(), r.notes(), r.location(), r.priority(), r.start().toString(),
            r.time() == null ? null : r.time().toString(), r.repeat(), r.remind(), r.done() == null ? null : r.done().toString(),
            next == null ? null : next.toString(), AppointmentRules.occursOn(r.start(), r.repeat(), r.done(), today),
            AppointmentRules.overdue(r.start(), r.repeat(), r.done(), today));
    }

    private LocalDate today(UUID u, Instant now) {
        var s = jdbc.queryForMap("select timezone, day_start_time from user_settings where user_id = ?", u);
        return DayCalendar.today(now, ZoneId.of((String) s.get("timezone")), ((Time) s.get("day_start_time")).toLocalTime());
    }

    /** Open ones (overdue first, then by next day and time) and the last 20 done. */
    public List<Appointment> list(UUID u, Instant now) {
        LocalDate today = today(u, now);
        List<Appointment> open = new ArrayList<>(), done = new ArrayList<>();
        for (Row r : jdbc.query("select " + COLS + " from routine_appointments where user_id = ? and (done_on is null or done_on >= ?) order by start_on",
                (rs, i) -> map(rs), u, Date.valueOf(today.minusDays(60)))) {
            (r.done() == null ? open : done).add(dto(r, today));
        }
        open.sort(Comparator.comparing((Appointment a) -> !a.overdue())
            .thenComparing(a -> a.overdue() ? a.startOn() : Objects.requireNonNullElse(a.nextOn(), "9999"))
            .thenComparing(a -> Objects.requireNonNullElse(a.time(), "99"))
            .thenComparing(a -> switch (a.priority()) { case "HIGH" -> 0; case "NORMAL" -> 1; default -> 2; }));
        done.sort(Comparator.comparing(Appointment::doneOn).reversed());
        open.addAll(done.subList(0, Math.min(20, done.size())));
        return open;
    }

    private static String text(String v, int max, String field, boolean required) {
        String s = v == null ? "" : v.trim();
        if ((required && s.isEmpty()) || s.length() > max) throw ApiException.badRequest("validation", "Invalid " + field);
        return s;
    }
    private record Clean(String title, String description, String notes, String location, String priority, LocalDate start, LocalTime time, String repeat, Integer remind) {}
    private static Clean clean(Input in) {
        String p = in.priority() == null ? "NORMAL" : in.priority();
        if (!Set.of("LOW", "NORMAL", "HIGH").contains(p)) throw ApiException.badRequest("validation", "Invalid priority");
        LocalDate start; LocalTime time = null;
        try {
            start = LocalDate.parse(in.startOn());
            if (in.time() != null && !in.time().isBlank()) time = LocalTime.parse(in.time());
        } catch (DateTimeParseException | NullPointerException e) { throw ApiException.badRequest("validation", "Invalid date or time"); }
        String rep = in.repeatWeekdays() == null || in.repeatWeekdays().isBlank() ? null : in.repeatWeekdays();
        if (rep != null && (!rep.matches("[01]{7}") || rep.equals("0000000"))) throw ApiException.badRequest("validation", "Invalid weekdays");
        Integer rm = in.remindMinutes();
        if (rm != null && (rm < 0 || rm > 10080)) throw ApiException.badRequest("validation", "Invalid reminder");
        return new Clean(text(in.title(), 120, "title", true), text(in.description(), 500, "description", false), text(in.notes(), 500, "notes", false),
            text(in.location(), 160, "location", false), p, start, time, rep, rm);
    }

    private Row row(UUID u, UUID id) {
        return jdbc.query("select " + COLS + " from routine_appointments where id = ? and user_id = ?", (rs, i) -> map(rs), id, u).stream().findFirst()
            .orElseThrow(() -> ApiException.notFound("not_found", "Not found"));
    }

    @Transactional
    public Appointment create(UUID u, Input in, Instant now) {
        Clean c = clean(in);
        UUID id = jdbc.queryForObject("insert into routine_appointments (user_id, title, description, notes, location, priority, start_on, at_time, repeat_weekdays, remind_minutes) values (?,?,?,?,?,?,?,?,?,?) returning id",
            UUID.class, u, c.title(), c.description(), c.notes(), c.location(), c.priority(), Date.valueOf(c.start()), c.time() == null ? null : Time.valueOf(c.time()), c.repeat(), c.remind());
        return dto(row(u, id), today(u, now));
    }

    @Transactional
    public Appointment update(UUID u, UUID id, Input in, Instant now) {
        row(u, id);
        Clean c = clean(in);
        // changing the schedule or the reminder lets it remind again today
        jdbc.update("update routine_appointments set title = ?, description = ?, notes = ?, location = ?, priority = ?, start_on = ?, at_time = ?, repeat_weekdays = ?, remind_minutes = ?, last_reminded_on = null where id = ?",
            c.title(), c.description(), c.notes(), c.location(), c.priority(), Date.valueOf(c.start()), c.time() == null ? null : Time.valueOf(c.time()), c.repeat(), c.remind(), id);
        return dto(row(u, id), today(u, now));
    }

    @Transactional
    public void delete(UUID u, UUID id) { jdbc.update("delete from routine_appointments where id = ? and user_id = ?", id, u); }

    /** Done ends it for good, repeating or not. Pays a little, once. */
    @Transactional
    public Result done(UUID u, UUID id, Instant now) {
        Row r = row(u, id);
        LocalDate today = today(u, now);
        if (r.done() != null) return new Result(dto(r, today), new RoutineService.Reward(0, 0));
        jdbc.update("update routine_appointments set done_on = ? where id = ?", Date.valueOf(today), id);
        var reward = routine.rewardOnce(u, "appointment:" + id, today, null, 0, AppointmentRules.TOKENS, AppointmentRules.XP, "routine.appointment", today);
        return new Result(dto(row(u, id), today), reward);
    }

    @Transactional
    public Appointment reopen(UUID u, UUID id, Instant now) {
        Row before = row(u, id);
        jdbc.update("update routine_appointments set done_on = null where id = ?", id);
        LocalDate today = today(u, now);
        if (before.done() != null) {
            // reopening takes back what "done" paid; done again pays again, once
            routine.revokeKey(u, "appointment:" + id, AppointmentRules.TOKENS, AppointmentRules.XP, "routine.appointment", today);
            routine.undoAchievements(u, today);
        }
        return dto(row(u, id), today);
    }

    /** Today's open appointments, for the "Today" tab. */
    public List<Appointment> today(UUID u, Instant now, boolean includeOverdue) {
        return list(u, now).stream().filter(a -> a.doneOn() == null && (a.today() || (includeOverdue && a.overdue()))).toList();
    }

    /* ---------------- reminders (driven by the tick) ---------------- */
    public record Due(UUID id, UUID userId, String title, String time, String language) {}

    /** Reminders due now and not sent today; each is marked as sent for that day. */
    @Transactional
    public List<Due> dueReminders(Instant now) {
        List<Due> out = new ArrayList<>();
        jdbc.query("""
            select a.id, a.user_id, a.title, a.start_on, a.at_time, a.repeat_weekdays, a.remind_minutes, a.last_reminded_on, s.timezone, s.day_start_time, s.language
            from routine_appointments a join user_settings s on s.user_id = a.user_id
            where a.done_on is null and a.remind_minutes is not null""", rs -> {
            ZoneId zone = ZoneId.of(rs.getString(9));
            LocalDate today = DayCalendar.today(now, zone, rs.getTime(10).toLocalTime());
            LocalDate start = rs.getDate(4).toLocalDate();
            Time at = rs.getTime(5);
            Date last = rs.getDate(8);
            if (!AppointmentRules.occursOn(start, rs.getString(6), null, today)) return;
            if (last != null && !last.toLocalDate().isBefore(today)) return;
            LocalDateTime due = AppointmentRules.reminderAt(today, at == null ? null : at.toLocalTime(), rs.getInt(7));
            if (LocalDateTime.ofInstant(now, zone).isBefore(due)) return;
            out.add(new Due(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), at == null ? null : at.toLocalTime().toString().substring(0, 5), rs.getString(11)));
            jdbc.update("update routine_appointments set last_reminded_on = ? where id = ?", Date.valueOf(today), rs.getObject(1, UUID.class));
        });
        return out;
    }

    public static String payload(Due d) {
        boolean en = "en".equals(d.language());
        String body = (d.time() == null ? "" : d.time() + " · ") + d.title();
        return "{\"title\":" + json(en ? "Appointment" : "Compromisso") + ",\"body\":" + json(body) + ",\"url\":\"/rotina?aba=compromissos\"}";
    }
    private static String json(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            switch (c) {
                case '"' -> b.append("\\\"");
                case '\\' -> b.append("\\\\");
                default -> { if (c < 0x20) b.append(String.format("\\u%04x", (int) c)); else b.append(c); }
            }
        }
        return b.append('"').toString();
    }
}
