package app.zimbro.finance;

import app.zimbro.config.ApiException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The user's financial month: the rule history in finance_month_rules, read through {@link MonthRules}. */
@Service
public class FinancialMonth {
    private final JdbcTemplate jdbc;

    public FinancialMonth(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    /** mode/day/cardId: the rule for the current month on; next: a rule already set to start next month (null if none). */
    public record Setting(String mode, int day, UUID cardId, MonthRules.Rule next, List<MonthRules.Period> preview) {}
    public record SettingInput(String mode, Integer startDay, UUID cardId) {}

    public List<MonthRules.Rule> rules(UUID userId) {
        return jdbc.query("select effective_from, mode, start_day, card_id from finance_month_rules where user_id = ? order by effective_from",
            (rs, i) -> new MonthRules.Rule(YearMonth.parse(rs.getString(1).trim()), rs.getString(2), rs.getInt(3), (UUID) rs.getObject(4)), userId);
    }

    public MonthRules.Period period(UUID userId, YearMonth label) { return MonthRules.period(rules(userId), label); }
    public YearMonth labelOf(UUID userId, LocalDate day) { return MonthRules.labelOf(rules(userId), day); }

    /** Parses a yyyy-MM label, or gives the month today belongs to. */
    public YearMonth label(UUID userId, String month, LocalDate today) {
        if (month == null || month.isBlank()) return labelOf(userId, today);
        try { return YearMonth.parse(month); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid month"); }
    }

    public Setting setting(UUID userId, LocalDate today) {
        List<MonthRules.Rule> rules = rules(userId);
        YearMonth now = MonthRules.labelOf(rules, today);
        MonthRules.Rule cur = MonthRules.ruleFor(rules, now);
        MonthRules.Rule nx = MonthRules.ruleFor(rules, now.plusMonths(1));
        MonthRules.Rule shown = nx == cur ? cur : nx;
        List<MonthRules.Period> preview = new ArrayList<>();
        for (int i = 0; i < 3; i++) preview.add(MonthRules.period(rules, now.plusMonths(i)));
        return new Setting(shown.mode(), shown.day(), shown.cardId(), nx == cur ? null : nx, preview);
    }

    /**
     * Sets how months are cut. The change starts with next month: the current month keeps its start and only its end moves,
     * and every month before it stays exactly as it was. day: the resolved start day (1 for calendar, the card's day for card modes).
     */
    @Transactional
    public void save(UUID userId, String mode, int day, UUID cardId, LocalDate today) {
        if (!MonthRules.MODES.contains(mode)) throw ApiException.badRequest("validation", "Invalid mode");
        if (day < 1 || day > 31) throw ApiException.badRequest("validation", "Invalid day");
        List<MonthRules.Rule> rules = rules(userId);
        YearMonth from = MonthRules.labelOf(rules, today).plusMonths(1);
        jdbc.update("delete from finance_month_rules where user_id = ? and effective_from >= ?", userId, from.toString());
        MonthRules.Rule before = MonthRules.ruleFor(rules(userId), from);
        if (before.mode().equals(mode) && before.day() == day && java.util.Objects.equals(before.cardId(), cardId)) return;
        jdbc.update("insert into finance_month_rules (user_id, effective_from, mode, start_day, card_id) values (?,?,?,?,?)", userId, from.toString(), mode, day, cardId);
    }

    /** A card's closing or due day changed: if months follow that card, they follow the new day from next month on. */
    @Transactional
    public void cardChanged(UUID userId, UUID cardId, Integer closingDay, Integer dueDay, LocalDate today) {
        List<MonthRules.Rule> rules = rules(userId);
        MonthRules.Rule latest = MonthRules.ruleFor(rules, MonthRules.labelOf(rules, today).plusMonths(1));
        if (!cardId.equals(latest.cardId())) return;
        Integer day = "CLOSING".equals(latest.mode()) ? closingDay : "DUE".equals(latest.mode()) ? dueDay : null;
        if (day == null) save(userId, "CALENDAR", 1, null, today); // the card is no longer a credit card: back to the calendar
        else save(userId, latest.mode(), day, cardId, today);
    }
}
