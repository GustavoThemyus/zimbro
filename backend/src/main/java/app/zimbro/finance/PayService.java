package app.zimbro.finance;

import app.zimbro.calendar.DayCalendar;
import app.zimbro.config.ApiException;
import app.zimbro.settings.UserSettings;
import app.zimbro.settings.UserSettingsRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Optional pay-day plans: when money is expected, and which of those days came in (marked by hand or by tying an income entry). */
@Service
public class PayService {
    private final JdbcTemplate jdbc;
    private final UserSettingsRepository settings;

    public PayService(JdbcTemplate jdbc, UserSettingsRepository settings) { this.jdbc = jdbc; this.settings = settings; }

    /** One pay day: received (with the entry that recorded it, if any) or still expected; late when it has passed. */
    public record PayDay(String dueOn, boolean received, String receivedOn, UUID txId, boolean late) {}
    /** days: a recent window and the next ones, oldest first. currency: of the plan's account (null without one). */
    public record Plan(UUID id, String name, BigDecimal amount, UUID accountId, String currency, String cadence, List<Integer> days, String startOn, boolean active, List<PayDay> payDays) {}
    public record PlanInput(String name, BigDecimal amount, UUID accountId, String cadence, List<Integer> days, String startOn, Boolean active) {}

    private LocalDate today(UUID userId, Instant now) {
        UserSettings s = settings.findById(userId).orElseThrow(() -> ApiException.notFound("no_settings", "No settings"));
        return DayCalendar.today(now, ZoneId.of(s.getTimezone()), s.getDayStartTime());
    }

    private record Row(UUID id, String name, BigDecimal amount, UUID accountId, String currency, String cadence, List<Integer> days, LocalDate start, boolean active) {}

    private List<Row> rows(UUID userId, UUID only) {
        String sql = "select p.id, p.name, p.amount, p.account_id, a.currency, p.cadence, p.days, p.start_on, p.active from finance_pay_plans p"
            + " left join finance_accounts a on a.id = p.account_id where p.user_id = ?" + (only == null ? "" : " and p.id = ?") + " order by p.active desc, p.created_at";
        return jdbc.query(sql, (rs, i) -> {
            Integer[] d = (Integer[]) rs.getArray("days").getArray();
            return new Row((UUID) rs.getObject(1), rs.getString(2), rs.getBigDecimal(3), (UUID) rs.getObject(4), rs.getString(5), rs.getString(6), List.of(d),
                rs.getDate(8).toLocalDate(), rs.getBoolean(9));
        }, only == null ? new Object[]{userId} : new Object[]{userId, only});
    }

    private Plan plan(Row r, LocalDate today) {
        Map<LocalDate, Object[]> got = new HashMap<>();
        jdbc.query("select due_on, received_on, tx_id from finance_pay_receipts where plan_id = ?",
            rs -> { got.put(rs.getDate(1).toLocalDate(), new Object[]{rs.getDate(2).toLocalDate(), rs.getObject(3)}); }, r.id());
        // the last ~6 weeks (to catch what is late) and the next ~2 months
        List<PayDay> out = new ArrayList<>();
        for (LocalDate d : PayRules.between(r.cadence(), r.days(), r.start(), today.minusDays(45), today.plusDays(62))) {
            Object[] g = got.get(d);
            out.add(new PayDay(d.toString(), g != null, g == null ? null : g[0].toString(), g == null ? null : (UUID) g[1], g == null && d.isBefore(today)));
        }
        return new Plan(r.id(), r.name(), r.amount() == null ? null : r.amount().setScale(2, RoundingMode.HALF_EVEN), r.accountId(), r.currency(), r.cadence(), r.days(),
            r.start().toString(), r.active(), out);
    }

    @Transactional(readOnly = true)
    public List<Plan> list(UUID userId, Instant now) {
        LocalDate today = today(userId, now);
        return rows(userId, null).stream().map((r) -> plan(r, today)).toList();
    }

    private Row own(UUID userId, UUID id) {
        return rows(userId, id).stream().findFirst().orElseThrow(() -> ApiException.notFound("not_found", "Plan not found"));
    }

    private void validate(UUID userId, PlanInput in) {
        if (in.name() == null || in.name().isBlank() || in.name().trim().length() > 60) throw ApiException.badRequest("validation", "Invalid name");
        if (in.amount() != null && in.amount().signum() <= 0) throw ApiException.badRequest("validation", "Invalid amount");
        List<Integer> days = in.days() == null ? List.of() : in.days();
        if (in.cadence() == null || !PayRules.valid(in.cadence(), days)) throw ApiException.badRequest("validation", "Pick the pay days for this cadence");
        if (in.accountId() != null) {
            Integer n = jdbc.queryForObject("select count(*) from finance_accounts where id = ? and user_id = ?", Integer.class, in.accountId(), userId);
            if (n == null || n == 0) throw ApiException.notFound("not_found", "Account not found");
        }
    }

    private static LocalDate start(PlanInput in, LocalDate today) {
        if (in.startOn() == null || in.startOn().isBlank()) return today;
        try { return LocalDate.parse(in.startOn()); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid start"); }
    }

    private static java.sql.Array days(JdbcTemplate jdbc, List<Integer> days) {
        return jdbc.execute((java.sql.Connection c) -> c.createArrayOf("integer", (days == null ? List.<Integer>of() : days).toArray()));
    }

    @Transactional
    public Plan create(UUID userId, PlanInput in, Instant now) {
        validate(userId, in);
        LocalDate today = today(userId, now);
        UUID id = jdbc.queryForObject("insert into finance_pay_plans (user_id, name, amount, account_id, cadence, days, start_on) values (?,?,?,?,?,?,?) returning id", UUID.class,
            userId, in.name().trim(), in.amount(), in.accountId(), in.cadence(), days(jdbc, in.days()), Date.valueOf(start(in, today)));
        return plan(own(userId, id), today);
    }

    @Transactional
    public Plan update(UUID userId, UUID id, PlanInput in, Instant now) {
        own(userId, id);
        validate(userId, in);
        LocalDate today = today(userId, now);
        jdbc.update("update finance_pay_plans set name = ?, amount = ?, account_id = ?, cadence = ?, days = ?, start_on = ?, active = ? where id = ?",
            in.name().trim(), in.amount(), in.accountId(), in.cadence(), days(jdbc, in.days()), Date.valueOf(start(in, today)), !Boolean.FALSE.equals(in.active()), id);
        return plan(own(userId, id), today);
    }

    @Transactional
    public void delete(UUID userId, UUID id) { own(userId, id); jdbc.update("delete from finance_pay_plans where id = ?", id); }

    /** Marks a pay day as received, optionally tied to an income entry of the user's (one entry pays one day). */
    @Transactional
    public Plan receive(UUID userId, UUID id, String dueOn, UUID txId, Instant now) {
        Row r = own(userId, id);
        LocalDate today = today(userId, now);
        LocalDate due;
        try { due = LocalDate.parse(dueOn); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid day"); }
        if (PayRules.between(r.cadence(), r.days(), r.start(), due, due).isEmpty()) throw ApiException.badRequest("validation", "Not a pay day of this plan");
        LocalDate on = today;
        if (txId != null) {
            var tx = jdbc.queryForList("select occurred_on from finance_transactions where id = ? and user_id = ? and kind = 'INCOME'", Date.class, txId, userId);
            if (tx.isEmpty()) throw ApiException.notFound("not_found", "Income entry not found");
            on = tx.get(0).toLocalDate();
            jdbc.update("delete from finance_pay_receipts where tx_id = ?", txId);
        }
        jdbc.update("insert into finance_pay_receipts (plan_id, due_on, tx_id, received_on) values (?,?,?,?) on conflict (plan_id, due_on) do update set tx_id = excluded.tx_id, received_on = excluded.received_on",
            id, Date.valueOf(due), txId, Date.valueOf(on));
        return plan(own(userId, id), today);
    }

    @Transactional
    public Plan unreceive(UUID userId, UUID id, String dueOn, Instant now) {
        own(userId, id);
        try { jdbc.update("delete from finance_pay_receipts where plan_id = ? and due_on = ?", id, Date.valueOf(LocalDate.parse(dueOn))); }
        catch (java.time.format.DateTimeParseException e) { throw ApiException.badRequest("validation", "Invalid day"); }
        return plan(own(userId, id), today(userId, now));
    }
}
