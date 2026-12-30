package app.zimbro.finance;

import app.zimbro.calendar.DayCalendar;
import app.zimbro.config.ApiException;
import app.zimbro.fx.FxMath;
import app.zimbro.fx.FxService;
import app.zimbro.gamification.GamificationService;
import app.zimbro.gamification.Module;
import app.zimbro.pictures.GoalPictureStore;
import app.zimbro.routine.RoutineService;
import app.zimbro.settings.UserSettings;
import app.zimbro.settings.UserSettingsRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FinanceService {
    static final Set<String> KINDS = Set.of("CHECKING", "SALARY", "WALLET", "SAVINGS", "INVESTMENT", "CRYPTO");
    static final int MAX_RECURRENCE_CATCH_UP = 62;

    private final JdbcTemplate jdbc;
    private final UserSettingsRepository settings;
    private final GamificationService gamification;
    private final FxService fx;

    private final GoalPictureStore pictures;
    private final RoutineService routine;

    private final app.zimbro.goals.OvershootBonus overshoot;
    private final FinancialMonth months;
    private final CardService cards;
    private final PayService pay;

    public FinanceService(JdbcTemplate jdbc, UserSettingsRepository settings, GamificationService gamification, FxService fx, GoalPictureStore pictures,
                          RoutineService routine, app.zimbro.goals.OvershootBonus overshoot, FinancialMonth months, CardService cards, PayService pay) {
        this.routine = routine; this.overshoot = overshoot; this.months = months; this.cards = cards; this.pay = pay;
        this.jdbc = jdbc; this.settings = settings; this.gamification = gamification; this.fx = fx; this.pictures = pictures;
    }

    /* ---------------- DTOs ---------------- */
    public record Account(UUID id, String name, String kind, String currency, BigDecimal initialBalance, BigDecimal balance, boolean archived, String institution) {}
    public record AccountInput(String name, String kind, String currency, BigDecimal initialBalance, String institution) {}
    /** Banks and payment institutions the app has a logo or mark for (the list lives in the frontend's institutions.ts too). */
    static final Set<String> INSTITUTIONS = Set.of("nubank", "c6", "itau", "bradesco", "santander", "inter", "bb", "caixa", "btg", "neon",
        "revolut", "wise", "nomad", "arq", "etherfi", "binance", "mercadopago", "picpay", "paypal");
    public record Category(UUID id, String name, String kind, String icon, String color, BigDecimal monthlyLimit, String limitCurrency) {}
    public record CategoryInput(String name, String kind, String icon, String color, BigDecimal monthlyLimit, String limitCurrency) {}
    /**
     * cardId: the card used (credit entries have onCredit and an invoiceId). toAccountId: where a TRANSFER goes (null for an invoice payment).
     * installmentNo/Count: "2 of 3". monthOverride: the month (yyyy-MM) the entry counts in when the user picked one; null follows its date.
     */
    public record Tx(UUID id, UUID accountId, UUID categoryId, String kind, BigDecimal amount, String currency, String date, String note,
                     UUID cardId, UUID toAccountId, boolean onCredit, UUID invoiceId, UUID installmentGroup, Integer installmentNo, Integer installmentCount,
                     String purchasedOn, String monthOverride, String ride, UUID recurrenceId) {}
    /** cardId: pay with a card (null: straight from the account). installments: 2..48 on a credit card. monthOverride: "" or null follows the date. */
    public record TxInput(UUID accountId, UUID categoryId, String kind, BigDecimal amount, String date, String note,
                          UUID cardId, Integer installments, String monthOverride, Boolean wholeGroup,
                          String ride, Boolean repeat, Boolean subscription, UUID payPlanId, String payDueOn) {}
    /** image: null (none), a ready-made key or "custom"; imageVersion changes whenever the picture does, for caching. */
    public record Goal(UUID id, String name, String currency, BigDecimal target, BigDecimal saved, String deadline, String completedOn,
                       String image, int imageFocus, long imageVersion, String createdOn, List<RoutineService.HabitSummary> habits, int bonusTokens, int bonusXp) {}
    /** image: null keeps it, "" removes it, a ready-made key picks it, "custom" keeps the uploaded one. imageFocus: null keeps it. */
    public record GoalInput(String name, String currency, BigDecimal target, String deadline, String image, Integer imageFocus) {}
    public record GoalImage(String mime, byte[] bytes) {}
    /** cardId: charged on that card (credit: into the invoice). subscription: shown on the Subscriptions tab. currency: of the account it's paid from. */
    public record Recurrence(UUID id, UUID accountId, UUID categoryId, String kind, BigDecimal amount, String note, String frequency, String nextOn, boolean active,
                             UUID cardId, boolean subscription, String currency, String service, long logoVersion) {}
    public record RecurrenceInput(UUID accountId, UUID categoryId, String kind, BigDecimal amount, String note, String frequency, String startOn,
                                  UUID cardId, Boolean subscription, String service) {}
    public record Reward(int tokens, int xp) {}
    public record TxResult(Tx tx, Reward reward) {}
    public record BudgetLine(UUID categoryId, String name, String icon, BigDecimal limit, String currency, BigDecimal spent) {}
    public record Slice(UUID categoryId, String name, String icon, String color, BigDecimal amount) {}
    public record Summary(String today, String month, String primaryCurrency, BigDecimal totalBalance, BigDecimal monthIncome, BigDecimal monthExpense,
                          int streak, boolean ratesMissing, List<Account> accounts, List<BudgetLine> budgets, List<Goal> goals, List<Slice> spending,
                          MonthRules.Period period, List<Slice> earning, BudgetTotal budget) {}
    /** The month's ceiling for all spending, and what the month's expenses add up to in its currency (same month as everything else). */
    public record BudgetTotal(BigDecimal limit, String currency, BigDecimal spent) {}
    public record BudgetInput(BigDecimal amount, String currency) {}
    public record ImportRow(String date, String description, BigDecimal amount, String kind, String hash, boolean duplicate) {}
    public record ImportItem(String date, String description, BigDecimal amount, String kind, String hash, UUID categoryId) {}

    /* ---------------- helpers ---------------- */
    private UserSettings s(UUID userId) { return settings.findById(userId).orElseThrow(() -> ApiException.notFound("no_settings", "No settings")); }
    private LocalDate today(UserSettings s, Instant now) { return DayCalendar.today(now, ZoneId.of(s.getTimezone()), s.getDayStartTime()); }
    private static BigDecimal bd(Object o) { return o == null ? null : (BigDecimal) o; }
    private static BigDecimal money(BigDecimal v) { return v == null ? null : v.setScale(8, RoundingMode.HALF_EVEN); }
    private static LocalDate date(String s, String field) {
        try { return LocalDate.parse(s); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid " + field); }
    }
    private static String cur(String c) {
        if (c == null || !FinanceRules.CURRENCIES.contains(c)) throw ApiException.badRequest("validation", "Unsupported currency");
        return c;
    }
    private static String name(String n, int max) {
        if (n == null || n.isBlank() || n.trim().length() > max) throw ApiException.badRequest("validation", "Invalid name");
        return n.trim();
    }
    private static BigDecimal positive(BigDecimal v) {
        if (v == null || v.signum() <= 0 || v.precision() - v.scale() > 15) throw ApiException.badRequest("validation", "Amount must be positive");
        return v;
    }
    private static String kind2(String k) {
        if (!"EXPENSE".equals(k) && !"INCOME".equals(k)) throw ApiException.badRequest("validation", "Invalid kind");
        return k;
    }
    private Map<String, BigDecimal> rates() {
        Map<String, BigDecimal> m = new HashMap<>();
        for (var r : fx.rates().rates()) m.put(r.code(), r.usdPerUnit());
        return m;
    }
    /** Null when no rate is known for the pair. */
    private static BigDecimal conv(BigDecimal amount, String from, String to, Map<String, BigDecimal> rates) {
        try { return FxMath.convert(amount, from, to, rates); } catch (IllegalArgumentException e) { return null; }
    }
    private void owns(String table, UUID id, UUID userId) {
        Integer n = jdbc.queryForObject("select count(*) from " + table + " where id = ? and user_id = ?", Integer.class, id, userId);
        if (n == null || n == 0) throw ApiException.notFound("not_found", "Not found");
    }

    /* ---------------- accounts ---------------- */
    private static final String ACCOUNT_SQL = """
        select a.id, a.name, a.kind, a.currency, a.initial_balance, a.archived, a.institution,
               a.initial_balance + coalesce((select sum(case when t.kind = 'INCOME' then t.amount when t.on_credit then 0 else -t.amount end)
                                             from finance_transactions t where t.account_id = a.id), 0)
                                 + coalesce((select sum(t.amount) from finance_transactions t where t.to_account_id = a.id), 0) as balance
          from finance_accounts a where a.user_id = ? """;

    @Transactional(readOnly = true)
    public List<Account> accounts(UUID userId) {
        return jdbc.query(ACCOUNT_SQL + " order by a.archived, a.position, a.created_at",
            (rs, i) -> new Account((UUID) rs.getObject("id"), rs.getString("name"), rs.getString("kind"), rs.getString("currency"),
                rs.getBigDecimal("initial_balance"), rs.getBigDecimal("balance"), rs.getBoolean("archived"), rs.getString("institution")), userId);
    }

    @Transactional
    public Account createAccount(UUID userId, AccountInput in) {
        if (!KINDS.contains(in.kind())) throw ApiException.badRequest("validation", "Invalid kind");
        BigDecimal init = in.initialBalance() == null ? BigDecimal.ZERO : in.initialBalance();
        if (init.precision() - init.scale() > 15) throw ApiException.badRequest("validation", "Amount too large");
        UUID id = jdbc.queryForObject("insert into finance_accounts (user_id, name, kind, currency, initial_balance, institution, position) values (?,?,?,?,?,?, (select coalesce(max(position),0)+1 from finance_accounts where user_id = ?)) returning id",
            UUID.class, userId, name(in.name(), 80), in.kind(), cur(in.currency()), money(init), institution(in.institution()), userId);
        return accounts(userId).stream().filter((a) -> a.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional
    public Account updateAccount(UUID userId, UUID id, AccountInput in, Boolean archived) {
        owns("finance_accounts", id, userId);
        if (!KINDS.contains(in.kind())) throw ApiException.badRequest("validation", "Invalid kind");
        BigDecimal init = in.initialBalance() == null ? BigDecimal.ZERO : in.initialBalance();
        // the currency is fixed once entries exist: they are stored in it
        Integer used = jdbc.queryForObject("select count(*) from finance_transactions where account_id = ?", Integer.class, id);
        String currentCur = jdbc.queryForObject("select currency from finance_accounts where id = ?", String.class, id);
        String newCur = used != null && used > 0 ? currentCur : cur(in.currency());
        jdbc.update("update finance_accounts set name = ?, kind = ?, currency = ?, initial_balance = ?, institution = ?, archived = coalesce(?, archived) where id = ?",
            name(in.name(), 80), in.kind(), newCur, money(init), institution(in.institution()), archived, id);
        return accounts(userId).stream().filter((a) -> a.id().equals(id)).findFirst().orElseThrow();
    }

    /** Null or blank is "other"; anything else must be on the list. */
    private static String institution(String v) {
        if (v == null || v.isBlank()) return null;
        if (!INSTITUTIONS.contains(v)) throw ApiException.badRequest("validation", "Invalid institution");
        return v;
    }

    @Transactional
    public void deleteAccount(UUID userId, UUID id) {
        owns("finance_accounts", id, userId);
        jdbc.update("delete from finance_accounts where id = ?", id);
    }

    /* ---------------- categories ---------------- */
    @Transactional
    public List<Category> categories(UUID userId) {
        ensureSeeded(userId);
        return jdbc.query("select id, name, kind, icon, color, monthly_limit, limit_currency from finance_categories where user_id = ? and not archived order by kind desc, name",
            (rs, i) -> new Category((UUID) rs.getObject("id"), rs.getString("name"), rs.getString("kind"), rs.getString("icon"), rs.getString("color"), rs.getBigDecimal("monthly_limit"), rs.getString("limit_currency")), userId);
    }

    void ensureSeeded(UUID userId) {
        Integer n = jdbc.queryForObject("select count(*) from finance_categories where user_id = ?", Integer.class, userId);
        if (n != null && n > 0) return;
        boolean pt = s(userId).getLanguage().startsWith("pt");
        String[][] defs = {
            {"EXPENSE", "house", pt ? "Moradia" : "Housing", "#6c8ebf"}, {"EXPENSE", "fork-knife", pt ? "Alimentação" : "Food", "#e8a33d"},
            {"EXPENSE", "car", pt ? "Transporte" : "Transport", "#9b7fd1"}, {"EXPENSE", "heartbeat", pt ? "Saúde" : "Health", "#e0607e"},
            {"EXPENSE", "film-strip", pt ? "Lazer" : "Leisure", "#4fb3a9"}, {"EXPENSE", "graduation-cap", pt ? "Estudos" : "Education", "#d9d36a"},
            {"EXPENSE", "tag", pt ? "Outros" : "Other", "#8a8380"},
            {"INCOME", "briefcase", pt ? "Salário" : "Salary", "#7fc46b"}, {"INCOME", "tag", pt ? "Outras receitas" : "Other income", "#5bb5d6"},
        };
        for (String[] d : defs) jdbc.update("insert into finance_categories (user_id, name, kind, icon, color) values (?,?,?,?,?)", userId, d[2], d[0], d[1], d[3]);
    }

    private void checkLimit(CategoryInput in) {
        if (in.monthlyLimit() != null) { positive(in.monthlyLimit()); cur(in.limitCurrency()); }
    }

    @Transactional
    public Category createCategory(UUID userId, CategoryInput in) {
        checkLimit(in);
        boolean limited = in.monthlyLimit() != null && "EXPENSE".equals(kind2(in.kind()));
        UUID id = jdbc.queryForObject("insert into finance_categories (user_id, name, kind, icon, color, monthly_limit, limit_currency) values (?,?,?,?,?,?,?) returning id",
            UUID.class, userId, name(in.name(), 60), kind2(in.kind()), icon(in.icon()), color(in.color()), limited ? money(in.monthlyLimit()) : null, limited ? in.limitCurrency() : null);
        return categories(userId).stream().filter((c) -> c.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional
    public Category updateCategory(UUID userId, UUID id, CategoryInput in) {
        owns("finance_categories", id, userId);
        checkLimit(in);
        boolean limited = in.monthlyLimit() != null && "EXPENSE".equals(kind2(in.kind()));
        jdbc.update("update finance_categories set name = ?, kind = ?, icon = ?, color = ?, monthly_limit = ?, limit_currency = ? where id = ?",
            name(in.name(), 60), in.kind(), icon(in.icon()), color(in.color()), limited ? money(in.monthlyLimit()) : null, limited ? in.limitCurrency() : null, id);
        return categories(userId).stream().filter((c) -> c.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional
    public void deleteCategory(UUID userId, UUID id) {
        owns("finance_categories", id, userId);
        jdbc.update("update finance_categories set archived = true, monthly_limit = null, limit_currency = null where id = ?", id); // keeps history readable
    }

    private static String icon(String i) { return i == null || !i.matches("[a-z-]{2,30}") ? "tag" : i; }
    private static String color(String c) { return c == null || !c.matches("#[0-9a-fA-F]{6}") ? "#8a8380" : c.toLowerCase(); }

    /* ---------------- financial month ---------------- */
    /** An entry counts in the month the user picked for it, or else in the month its date falls in. */
    static final String IN_MONTH = "(t.month_override = ? or (t.month_override is null and t.occurred_on between ? and ?))";
    static List<Object> inMonthArgs(MonthRules.Period p) { return List.of(p.label(), Date.valueOf(p.start()), Date.valueOf(p.end())); }

    public MonthRules.Period period(UUID userId, String month, Instant now) { return months.period(userId, months.label(userId, month, today(s(userId), now))); }

    public FinancialMonth.Setting monthSetting(UUID userId, Instant now) { return months.setting(userId, today(s(userId), now)); }

    /** Calendar (day 1), a custom day, or a credit card's closing or due day. Starts next month; past months never move. */
    @Transactional
    public FinancialMonth.Setting saveMonthSetting(UUID userId, FinancialMonth.SettingInput in, Instant now) {
        LocalDate today = today(s(userId), now);
        String mode = in.mode() == null ? "" : in.mode();
        switch (mode) {
            case "CALENDAR" -> months.save(userId, mode, 1, null, today);
            case "CUSTOM" -> {
                if (in.startDay() == null || in.startDay() < 1 || in.startDay() > 31) throw ApiException.badRequest("validation", "Pick a day from 1 to 31");
                months.save(userId, mode, in.startDay(), null, today);
            }
            case "CLOSING", "DUE" -> {
                if (in.cardId() == null) throw ApiException.badRequest("no_card", "Pick a credit card");
                var days = jdbc.query("select closing_day, due_day from finance_cards where id = ? and user_id = ? and kind = 'CREDIT' and not archived",
                    (rs, i) -> new int[]{rs.getInt(1), rs.getInt(2)}, in.cardId(), userId);
                if (days.isEmpty()) throw ApiException.badRequest("no_card", "Pick a credit card");
                months.save(userId, mode, "CLOSING".equals(mode) ? days.get(0)[0] : days.get(0)[1], in.cardId(), today);
            }
            default -> throw ApiException.badRequest("validation", "Invalid mode");
        }
        return months.setting(userId, today);
    }

    /* ---------------- transactions ---------------- */
    private static Tx tx(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new Tx((UUID) rs.getObject("id"), (UUID) rs.getObject("account_id"), (UUID) rs.getObject("category_id"), rs.getString("kind"),
            rs.getBigDecimal("amount"), rs.getString("currency"), rs.getDate("occurred_on").toString(), rs.getString("note"),
            (UUID) rs.getObject("card_id"), (UUID) rs.getObject("to_account_id"), rs.getBoolean("on_credit"), (UUID) rs.getObject("invoice_id"),
            (UUID) rs.getObject("installment_group"), (Integer) rs.getObject("installment_no"), (Integer) rs.getObject("installment_count"),
            rs.getDate("purchased_on") == null ? null : rs.getDate("purchased_on").toString(), rs.getString("month_override") == null ? null : rs.getString("month_override").trim(),
            rs.getString("ride"), (UUID) rs.getObject("recurrence_id"));
    }

    private static String ride(String r, String kind) {
        if (r == null || r.isBlank()) return null;
        if (!Set.of("UBER", "NINETY9", "INDRIVE").contains(r)) throw ApiException.badRequest("validation", "Invalid ride app");
        if (!"EXPENSE".equals(kind)) throw ApiException.badRequest("validation", "A ride app is for expenses");
        return r;
    }
    private static final String TX_SQL = "select t.id, t.account_id, t.category_id, t.kind, t.amount, a.currency, t.occurred_on, t.note, t.card_id, t.to_account_id, t.on_credit, t.invoice_id, t.installment_group, t.installment_no, t.installment_count, t.purchased_on, t.month_override, t.ride, t.recurrence_id from finance_transactions t join finance_accounts a on a.id = t.account_id where t.user_id = ? ";

    @Transactional
    public List<Tx> transactions(UUID userId, String month, UUID accountId, Instant now) { return transactions(userId, month, accountId, null, null, now); }

    /** category: a category id, or "none" for entries without one; kind: EXPENSE or INCOME. Both optional. */
    @Transactional
    public List<Tx> transactions(UUID userId, String month, UUID accountId, String category, String kind, Instant now) {
        materializeRecurrences(userId, now);
        MonthRules.Period p = months.period(userId, months.label(userId, month, today(s(userId), now)));
        List<Object> args = new ArrayList<>(List.of(userId));
        args.addAll(inMonthArgs(p));
        String extra = "";
        if (accountId != null) { extra = " and (t.account_id = ? or t.to_account_id = ?)"; args.add(accountId); args.add(accountId); }
        if (kind != null && !kind.isBlank()) { extra += " and t.kind = ?"; args.add(kind2(kind)); }
        if ("none".equals(category)) extra += " and t.category_id is null";
        else if (category != null && !category.isBlank()) {
            try { args.add(UUID.fromString(category)); } catch (IllegalArgumentException e) { throw ApiException.badRequest("validation", "Invalid category"); }
            extra += " and t.category_id = ?";
        }
        return jdbc.query(TX_SQL + " and " + IN_MONTH + extra + " order by t.occurred_on desc, t.created_at desc limit 500", (rs, i) -> tx(rs), args.toArray());
    }

    private void checkRefs(UUID userId, UUID accountId, UUID categoryId, String kind) {
        owns("finance_accounts", accountId, userId);
        if (categoryId != null) {
            String ck = jdbc.query("select kind from finance_categories where id = ? and user_id = ?", (rs, i) -> rs.getString(1), categoryId, userId).stream().findFirst()
                .orElseThrow(() -> ApiException.notFound("not_found", "Category not found"));
            if (!ck.equals(kind)) throw ApiException.badRequest("validation", "Category kind does not match");
        }
    }

    @Transactional
    public TxResult createTx(UUID userId, TxInput in, Instant now) {
        kind2(in.kind()); positive(in.amount());
        LocalDate day = date(in.date(), "date");
        UserSettings us = s(userId);
        if (day.isAfter(today(us, now).plusDays(1))) throw ApiException.badRequest("validation", "Date is in the future");
        boolean repeat = Boolean.TRUE.equals(in.repeat());
        if (repeat && in.installments() != null && in.installments() > 1) throw ApiException.badRequest("validation", "An installment purchase doesn't repeat");
        List<UUID> ids = insertEntry(userId, in, day, null);
        if (repeat) {
            // this entry is the first one; the next comes on the same day next month
            UUID acc = jdbc.queryForObject("select account_id from finance_transactions where id = ?", UUID.class, ids.get(0));
            UUID rec = jdbc.queryForObject("insert into finance_recurrences (user_id, account_id, card_id, category_id, kind, amount, note, frequency, next_on, day_anchor, subscription)"
                    + " values (?,?,?,?,?,?,?, 'MONTHLY', ?,?,?) returning id", UUID.class, userId, in.cardId() == null ? acc : jdbc.queryForObject("select account_id from finance_cards where id = ?", UUID.class, in.cardId()),
                in.cardId(), in.categoryId(), in.kind(), money(in.amount()), note(in.note()), Date.valueOf(FinanceRules.nextOccurrence("MONTHLY", day, day.getDayOfMonth())),
                day.getDayOfMonth(), Boolean.TRUE.equals(in.subscription()));
            jdbc.update("update finance_transactions set recurrence_id = ? where id = ?", rec, ids.get(0));
        }
        // an income can mark one of the user's pay days as received
        if (in.payPlanId() != null && "INCOME".equals(in.kind())) pay.receive(userId, in.payPlanId(), in.payDueOn(), ids.get(0), now);
        Reward r = rewardEntry(userId, today(us, now));
        Tx t = jdbc.query(TX_SQL + " and t.id = ?", (rs, i) -> tx(rs), userId, ids.get(0)).get(0);
        return new TxResult(t, r);
    }

    private static String monthOverride(String m) {
        if (m == null || m.isBlank()) return null;
        try { return YearMonth.parse(m.trim()).toString(); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid month"); }
    }

    private static String note(String n) { return n == null ? "" : n.trim().substring(0, Math.min(200, n.trim().length())); }

    /**
     * Records an entry: paid from an account, or with a card (debit: off its account; prepaid: off the card's balance; credit: into the
     * invoice its date falls in). In N installments (credit only) it becomes N rows a month apart, one per invoice; the cents left over
     * go on the first. group: the installment group to reuse when one is re-made after an edit.
     */
    private List<UUID> insertEntry(UUID userId, TxInput in, LocalDate day, UUID group) {
        String override = monthOverride(in.monthOverride());
        UUID account = in.accountId(), cardId = null;
        boolean credit = false;
        if (in.cardId() != null) {
            CardService.Route rt = cards.route(userId, in.cardId());
            account = rt.accountId(); credit = rt.onCredit(); cardId = rt.cardId();
        }
        checkRefs(userId, account, in.categoryId(), in.kind());
        String ride = ride(in.ride(), in.kind());
        int n = in.installments() == null ? 1 : in.installments();
        if (n < 1 || n > 48) throw ApiException.badRequest("validation", "Installments from 1 to 48");
        if (n > 1 && !(credit && "EXPENSE".equals(in.kind()))) throw ApiException.badRequest("validation", "Installments are for credit card purchases");
        BigDecimal total = money(in.amount());
        List<UUID> ids = new ArrayList<>();
        if (n == 1) {
            ids.add(jdbc.queryForObject("insert into finance_transactions (user_id, account_id, category_id, kind, amount, occurred_on, note, card_id, on_credit, invoice_id, month_override, ride)"
                    + " values (?,?,?,?,?,?,?,?,?,?,?,?) returning id", UUID.class, userId, account, in.categoryId(), in.kind(), total, Date.valueOf(day), note(in.note()),
                cardId, credit, credit ? cards.invoiceFor(userId, cardId, day) : null, override, ride));
            return ids;
        }
        UUID g = group != null ? group : UUID.randomUUID();
        BigDecimal part = total.divide(BigDecimal.valueOf(n), 2, RoundingMode.DOWN);
        BigDecimal first = total.subtract(part.multiply(BigDecimal.valueOf(n - 1)));
        for (int k = 1; k <= n; k++) {
            LocalDate d = day.plusMonths(k - 1);
            String mo = override == null ? null : YearMonth.parse(override).plusMonths(k - 1).toString();
            ids.add(jdbc.queryForObject("insert into finance_transactions (user_id, account_id, category_id, kind, amount, occurred_on, note, card_id, on_credit, invoice_id, month_override,"
                    + " installment_group, installment_no, installment_count, purchased_on, ride) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) returning id", UUID.class,
                userId, account, in.categoryId(), in.kind(), money(k == 1 ? first : part), Date.valueOf(d), note(in.note()), cardId, true,
                cards.invoiceFor(userId, cardId, d), mo, g, k, n, Date.valueOf(day), ride));
        }
        return ids;
    }

    /**
     * Edits an entry. Installments: by default the whole purchase is re-made from the new values (date = the purchase date), so every
     * installment follows; with wholeGroup=false only this installment's amount, category, note and month change. Transfers (top-ups,
     * invoice payments) aren't edited: they are taken back by deleting them.
     */
    @Transactional
    public Tx updateTx(UUID userId, UUID id, TxInput in) {
        owns("finance_transactions", id, userId);
        kind2(in.kind()); positive(in.amount());
        var cur = jdbc.query("select kind, installment_group from finance_transactions where id = ?", (rs, i) -> new Object[]{rs.getString(1), rs.getObject(2)}, id).get(0);
        if ("TRANSFER".equals(cur[0])) throw ApiException.badRequest("transfer", "Transfers can't be edited; delete them instead");
        UUID group = (UUID) cur[1];
        LocalDate day = date(in.date(), "date");
        if (group != null && Boolean.FALSE.equals(in.wholeGroup())) {
            UUID cat = in.categoryId();
            if (cat != null) checkRefs(userId, jdbc.queryForObject("select account_id from finance_transactions where id = ?", UUID.class, id), cat, in.kind());
            jdbc.update("update finance_transactions set category_id = ?, amount = ?, note = ?, month_override = ?, ride = ? where id = ?", cat, money(in.amount()), note(in.note()), monthOverride(in.monthOverride()), ride(in.ride(), in.kind()), id);
            return jdbc.query(TX_SQL + " and t.id = ?", (rs, i) -> tx(rs), userId, id).get(0);
        }
        boolean remake = group != null || (in.installments() != null && in.installments() > 1);
        if (remake) {
            if (group != null) jdbc.update("delete from finance_transactions where installment_group = ? and user_id = ?", group, userId);
            else jdbc.update("delete from finance_transactions where id = ?", id);
            List<UUID> ids = insertEntry(userId, in, day, group);
            return jdbc.query(TX_SQL + " and t.id = ?", (rs, i) -> tx(rs), userId, ids.get(0)).get(0);
        }
        UUID account = in.accountId(), cardId = null;
        boolean credit = false;
        if (in.cardId() != null) {
            CardService.Route rt = cards.route(userId, in.cardId());
            account = rt.accountId(); credit = rt.onCredit(); cardId = rt.cardId();
        }
        checkRefs(userId, account, in.categoryId(), in.kind());
        jdbc.update("update finance_transactions set account_id = ?, category_id = ?, kind = ?, amount = ?, occurred_on = ?, note = ?, card_id = ?, on_credit = ?, invoice_id = ?, month_override = ?, ride = ? where id = ?",
            account, in.categoryId(), in.kind(), money(in.amount()), Date.valueOf(day), note(in.note()), cardId, credit,
            credit ? cards.invoiceFor(userId, cardId, day) : null, monthOverride(in.monthOverride()), ride(in.ride(), in.kind()), id);
        return jdbc.query(TX_SQL + " and t.id = ?", (rs, i) -> tx(rs), userId, id).get(0);
    }

    /** Deletes an entry; an installment takes the whole purchase with it unless onlyThis. Deleting an invoice payment reopens the invoice. */
    @Transactional
    public void deleteTx(UUID userId, UUID id, boolean onlyThis) {
        owns("finance_transactions", id, userId);
        UUID group = jdbc.queryForObject("select installment_group from finance_transactions where id = ?", UUID.class, id);
        cards.paymentDeleted(id);
        if (group != null && !onlyThis) jdbc.update("delete from finance_transactions where installment_group = ? and user_id = ?", group, userId);
        else jdbc.update("delete from finance_transactions where id = ?", id);
    }

    /** A credit card invoice's entries, newest first. */
    public List<Tx> invoiceEntries(UUID userId, UUID invoiceId) {
        return jdbc.query(TX_SQL + " and t.invoice_id = ? order by t.occurred_on desc, t.created_at desc", (rs, i) -> tx(rs), userId, invoiceId);
    }

    /* ---------------- rewards (finance pays the most, see GamificationMath) ---------------- */
    /** One reward per day for logging; a bonus when the streak reaches a multiple of 7. */
    Reward rewardEntry(UUID userId, LocalDate today) {
        int added = jdbc.update("insert into finance_daily_reward (user_id, day) values (?, ?) on conflict do nothing", userId, Date.valueOf(today));
        if (added == 0) return new Reward(0, 0);
        int streak = streak(userId, today);
        boolean bonus = FinanceRules.streakMilestone(streak);
        var a = gamification.award(userId, Module.FINANCE, bonus ? 6 : 1, bonus ? 24 : 3, bonus ? "finance.streak." + streak : "finance.log", today);
        return new Reward(a.tokens(), a.xp());
    }

    int streak(UUID userId, LocalDate today) {
        Set<LocalDate> days = new HashSet<>(jdbc.query("select distinct occurred_on from finance_transactions where user_id = ? and occurred_on >= ? and recurrence_id is null and import_hash is null and kind <> 'TRANSFER' and coalesce(installment_no, 1) = 1",
            (rs, i) -> rs.getDate("occurred_on").toLocalDate(), userId, Date.valueOf(today.minusDays(400))));
        return FinanceRules.streak(days, today);
    }

    /* ---------------- goals ---------------- */
    @Transactional(readOnly = true)
    public List<Goal> goals(UUID userId) {
        Instant now = Instant.now();
        ZoneId zone = ZoneId.of(s(userId).getTimezone());
        Map<UUID, List<UUID>> links = new HashMap<>();
        jdbc.query("select h.goal_id, h.habit_id from finance_goal_habits h join finance_goals g on g.id = h.goal_id where g.user_id = ?",
            (RowCallbackHandler) (rs) -> links.computeIfAbsent((UUID) rs.getObject(1), (k) -> new ArrayList<>()).add((UUID) rs.getObject(2)), userId);
        Set<UUID> all = new LinkedHashSet<>();
        links.values().forEach(all::addAll);
        Map<UUID, RoutineService.HabitSummary> summaries = new HashMap<>();
        for (var h : routine.habitSummaries(userId, all, now)) summaries.put(h.id(), h);
        Map<UUID, app.zimbro.goals.OvershootBonus.Paid> bonus = overshoot.paid(userId, app.zimbro.goals.OvershootBonus.FINANCE);
        return jdbc.query("select id, name, currency, target, saved, deadline, completed_on, image, image_focus, image_version, created_at from finance_goals where user_id = ? order by completed_on nulls first, created_at", (rs, i) -> {
            UUID id = (UUID) rs.getObject("id");
            var hs = links.getOrDefault(id, List.of()).stream().map(summaries::get).filter(Objects::nonNull).toList();
            return new Goal(id, rs.getString("name"), rs.getString("currency"), rs.getBigDecimal("target"), rs.getBigDecimal("saved"),
                rs.getDate("deadline") == null ? null : rs.getDate("deadline").toString(), rs.getDate("completed_on") == null ? null : rs.getDate("completed_on").toString(),
                rs.getString("image"), rs.getInt("image_focus"), rs.getLong("image_version"),
                rs.getTimestamp("created_at").toInstant().atZone(zone).toLocalDate().toString(), hs,
                bonus.getOrDefault(id, new app.zimbro.goals.OvershootBonus.Paid(0, 0)).tokens(), bonus.getOrDefault(id, new app.zimbro.goals.OvershootBonus.Paid(0, 0)).xp());
        }, userId);
    }

    /** Links Rotina habits to a financial goal (replacing the list); someone else's habit is a 404. */
    @Transactional
    public Goal linkGoalHabits(UUID userId, UUID goalId, List<UUID> ids) {
        owns("finance_goals", goalId, userId);
        List<UUID> list = ids == null ? List.of() : new ArrayList<>(new LinkedHashSet<>(ids));
        if (list.size() > app.zimbro.goals.GoalRules.HABITS_MAX) throw ApiException.badRequest("validation", "Too many habits");
        for (UUID h : list) {
            Integer n = jdbc.queryForObject("select count(*) from routine_habits where id = ? and user_id = ?", Integer.class, h, userId);
            if (n == null || n == 0) throw ApiException.notFound("not_found", "Habit not found");
        }
        jdbc.update("delete from finance_goal_habits where goal_id = ?", goalId);
        for (UUID h : list) jdbc.update("insert into finance_goal_habits (goal_id, habit_id) values (?,?)", goalId, h);
        return goals(userId).stream().filter((g) -> g.id().equals(goalId)).findFirst().orElseThrow();
    }

    @Transactional
    public Goal createGoal(UUID userId, GoalInput in) {
        UUID id = jdbc.queryForObject("insert into finance_goals (user_id, name, currency, target, deadline) values (?,?,?,?,?) returning id", UUID.class,
            userId, name(in.name(), 80), cur(in.currency()), money(positive(in.target())), in.deadline() == null || in.deadline().isBlank() ? null : Date.valueOf(date(in.deadline(), "deadline")));
        applyImage(id, in);
        // a new target or deadline can change the bonus for going past it
        Goal g = goals(userId).stream().filter((x) -> x.id().equals(id)).findFirst().orElseThrow();
        var b = overshootOf(userId, g, today(s(userId), Instant.now()));
        return b.tokens() == 0 && b.xp() == 0 ? g : goals(userId).stream().filter((x) -> x.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional
    public Goal updateGoal(UUID userId, UUID id, GoalInput in) {
        owns("finance_goals", id, userId);
        jdbc.update("update finance_goals set name = ?, target = ?, deadline = ? where id = ?", name(in.name(), 80), money(positive(in.target())),
            in.deadline() == null || in.deadline().isBlank() ? null : Date.valueOf(date(in.deadline(), "deadline")), id);
        applyImage(id, in);
        return goals(userId).stream().filter((g) -> g.id().equals(id)).findFirst().orElseThrow();
    }

    private void applyImage(UUID goalId, GoalInput in) { pictures.apply(GoalPictureStore.Kind.FINANCE, goalId, in.image(), in.imageFocus()); }

    /** The user's own picture, already shrunk by the app: WebP, JPEG or PNG, checked by its first bytes, at most 400 KB. */
    @Transactional
    public Goal uploadGoalImage(UUID userId, UUID goalId, byte[] bytes) {
        owns("finance_goals", goalId, userId);
        pictures.upload(GoalPictureStore.Kind.FINANCE, goalId, bytes);
        return goals(userId).stream().filter((g) -> g.id().equals(goalId)).findFirst().orElseThrow();
    }

    @Transactional(readOnly = true)
    public GoalImage goalImage(UUID userId, UUID goalId) {
        owns("finance_goals", goalId, userId);
        var p = pictures.load(GoalPictureStore.Kind.FINANCE, goalId);
        return new GoalImage(p.mime(), p.bytes());
    }

    @Transactional
    public void deleteGoal(UUID userId, UUID id) {
        owns("finance_goals", id, userId);
        jdbc.update("delete from finance_goals where id = ?", id);
    }

    public record ContributeResult(Goal goal, Reward reward, boolean completed) {}

    @Transactional
    public ContributeResult contribute(UUID userId, UUID goalId, BigDecimal amount, Instant now) {
        owns("finance_goals", goalId, userId);
        positive(amount);
        LocalDate today = today(s(userId), now);
        jdbc.update("insert into finance_goal_contributions (goal_id, user_id, amount, occurred_on) values (?,?,?,?)", goalId, userId, money(amount), Date.valueOf(today));
        jdbc.update("update finance_goals set saved = saved + ? where id = ?", money(amount), goalId);
        Goal g = goals(userId).stream().filter((x) -> x.id().equals(goalId)).findFirst().orElseThrow();
        int tokens = 0, xp = 0;
        Integer todays = jdbc.queryForObject("select count(*) from finance_goal_contributions where user_id = ? and occurred_on = ?", Integer.class, userId, Date.valueOf(today));
        if (todays != null && todays <= 3) { var a = gamification.award(userId, Module.FINANCE, 1, 4, "finance.goal.contribution", today); tokens += a.tokens(); xp += a.xp(); }
        boolean completed = false;
        if (g.completedOn() == null && FinanceRules.goalReached(g.saved(), g.target())) {
            completed = true;
            jdbc.update("update finance_goals set completed_on = ? where id = ?", Date.valueOf(today), goalId);
            var a = gamification.award(userId, Module.FINANCE, 20, 60, "finance.goal.completed", today); tokens += a.tokens(); xp += a.xp();
            g = goals(userId).stream().filter((x) -> x.id().equals(goalId)).findFirst().orElseThrow();
        }
        var b = overshootOf(userId, g, today);
        if (b.tokens() != 0 || b.xp() != 0) { tokens += b.tokens(); xp += b.xp(); g = goals(userId).stream().filter((x) -> x.id().equals(goalId)).findFirst().orElseThrow(); }
        return new ContributeResult(g, new Reward(tokens, xp), completed);
    }

    /**
     * Takes money out of a goal (never more than is saved). Dropping below the target reopens a reached goal and gives back
     * its completion reward; going past it again pays it again. The bonus for going past follows the new amount.
     */
    @Transactional
    public ContributeResult withdraw(UUID userId, UUID goalId, BigDecimal amount, Instant now) {
        owns("finance_goals", goalId, userId);
        positive(amount);
        LocalDate today = today(s(userId), now);
        Goal g = goals(userId).stream().filter((x) -> x.id().equals(goalId)).findFirst().orElseThrow();
        if (money(amount).compareTo(g.saved()) > 0) throw ApiException.badRequest("too_much", "More than is saved");
        jdbc.update("update finance_goals set saved = saved - ? where id = ?", money(amount), goalId);
        g = goals(userId).stream().filter((x) -> x.id().equals(goalId)).findFirst().orElseThrow();
        int tokens = 0, xp = 0;
        if (g.completedOn() != null && !FinanceRules.goalReached(g.saved(), g.target())) {
            jdbc.update("update finance_goals set completed_on = null where id = ?", goalId);
            var r = gamification.revoke(userId, Module.FINANCE, app.zimbro.gamification.GamificationMath.tokensFor(Module.FINANCE, 20),
                app.zimbro.gamification.GamificationMath.tokensFor(Module.FINANCE, 60), "finance.goal.completed", today);
            tokens += r.tokens(); xp += r.xp();
        }
        g = goals(userId).stream().filter((x) -> x.id().equals(goalId)).findFirst().orElseThrow();
        var b = overshootOf(userId, g, today);
        if (b.tokens() != 0 || b.xp() != 0) { tokens += b.tokens(); xp += b.xp(); g = goals(userId).stream().filter((x) -> x.id().equals(goalId)).findFirst().orElseThrow(); }
        return new ContributeResult(g, new Reward(tokens, xp), false);
    }

    /** Saved past the target before the deadline: a bonus in proportion to how far past (see OvershootBonus). */
    private app.zimbro.goals.OvershootBonus.Paid overshootOf(UUID userId, Goal g, LocalDate today) {
        return overshoot.settle(userId, app.zimbro.goals.OvershootBonus.FINANCE, g.id(), g.saved(), g.target(),
            g.deadline() == null ? null : LocalDate.parse(g.deadline()), today, Module.FINANCE, 20, 60, "finance.goal.overshoot");
    }

    /** A known service's key (its logo), or null; blank removes it. */
    private static String service(String k) {
        if (k == null || k.isBlank()) return null;
        if (!k.matches("[a-z0-9]{2,20}")) throw ApiException.badRequest("validation", "Invalid service");
        return k;
    }

    /* ---------------- recurrences ---------------- */
    @Transactional(readOnly = true)
    public List<Recurrence> recurrences(UUID userId) {
        return jdbc.query("select r.id, r.account_id, r.category_id, r.kind, r.amount, r.note, r.frequency, r.next_on, r.active, r.card_id, r.subscription, a.currency, r.service, r.logo_version"
                + " from finance_recurrences r join finance_accounts a on a.id = r.account_id where r.user_id = ? order by r.active desc, r.next_on",
            (rs, i) -> new Recurrence((UUID) rs.getObject("id"), (UUID) rs.getObject("account_id"), (UUID) rs.getObject("category_id"), rs.getString("kind"),
                rs.getBigDecimal("amount"), rs.getString("note"), rs.getString("frequency"), rs.getDate("next_on").toString(), rs.getBoolean("active"),
                (UUID) rs.getObject("card_id"), rs.getBoolean("subscription"), rs.getString("currency"), rs.getString("service"), rs.getLong("logo_version")), userId);
    }

    @Transactional
    public Recurrence createRecurrence(UUID userId, RecurrenceInput in, Instant now) {
        kind2(in.kind()); positive(in.amount());
        if (!Set.of("WEEKLY", "MONTHLY", "YEARLY").contains(in.frequency())) throw ApiException.badRequest("validation", "Invalid frequency");
        UUID account = in.accountId();
        if (in.cardId() != null) account = cards.route(userId, in.cardId()).accountId();
        checkRefs(userId, account, in.categoryId(), in.kind());
        boolean sub = Boolean.TRUE.equals(in.subscription());
        if (sub && (in.note() == null || in.note().isBlank())) throw ApiException.badRequest("validation", "A subscription needs a name");
        LocalDate start = date(in.startOn(), "start");
        UUID id = jdbc.queryForObject("insert into finance_recurrences (user_id, account_id, card_id, category_id, kind, amount, note, frequency, next_on, day_anchor, subscription, service) values (?,?,?,?,?,?,?,?,?,?,?,?) returning id",
            UUID.class, userId, account, in.cardId(), in.categoryId(), in.kind(), money(in.amount()), note(in.note()), in.frequency(), Date.valueOf(start), start.getDayOfMonth(), sub, service(in.service()));
        materializeRecurrences(userId, now);
        return recurrences(userId).stream().filter((r) -> r.id().equals(id)).findFirst().orElseThrow();
    }

    /** Edits a recurring entry from now on (entries already made stay as they were). startOn: the next charge. */
    @Transactional
    public Recurrence updateRecurrence(UUID userId, UUID id, RecurrenceInput in, Instant now) {
        owns("finance_recurrences", id, userId);
        kind2(in.kind()); positive(in.amount());
        if (!Set.of("WEEKLY", "MONTHLY", "YEARLY").contains(in.frequency())) throw ApiException.badRequest("validation", "Invalid frequency");
        UUID account = in.accountId();
        if (in.cardId() != null) account = cards.route(userId, in.cardId()).accountId();
        checkRefs(userId, account, in.categoryId(), in.kind());
        boolean sub = Boolean.TRUE.equals(in.subscription());
        if (sub && (in.note() == null || in.note().isBlank())) throw ApiException.badRequest("validation", "A subscription needs a name");
        LocalDate next = date(in.startOn(), "start");
        jdbc.update("update finance_recurrences set account_id = ?, card_id = ?, category_id = ?, kind = ?, amount = ?, note = ?, frequency = ?, next_on = ?, day_anchor = ?, subscription = ?, service = ? where id = ?",
            account, in.cardId(), in.categoryId(), in.kind(), money(in.amount()), note(in.note()), in.frequency(), Date.valueOf(next), next.getDayOfMonth(), sub, service(in.service()), id);
        materializeRecurrences(userId, now);
        return recurrences(userId).stream().filter((x) -> x.id().equals(id)).findFirst().orElseThrow();
    }

    public record Logo(String mime, byte[] bytes) {}

    /** The user's own logo for a subscription (WebP, JPEG or PNG); each upload bumps the version, so the app asks for a new address. */
    @Transactional
    public Recurrence uploadLogo(UUID userId, UUID id, byte[] bytes) {
        owns("finance_recurrences", id, userId);
        String mime = app.zimbro.pictures.PictureRules.mime(bytes);
        if (mime == null) throw ApiException.badRequest("validation", "Send a WebP, JPEG or PNG picture");
        if (bytes.length > 200 * 1024) throw ApiException.badRequest("validation", "Picture too large");
        jdbc.update("insert into finance_recurrence_logos (recurrence_id, mime, bytes) values (?,?,?) on conflict (recurrence_id) do update set mime = excluded.mime, bytes = excluded.bytes", id, mime, bytes);
        jdbc.update("update finance_recurrences set logo_version = logo_version + 1 where id = ?", id);
        return recurrences(userId).stream().filter((x) -> x.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional
    public void deleteLogo(UUID userId, UUID id) {
        owns("finance_recurrences", id, userId);
        jdbc.update("delete from finance_recurrence_logos where recurrence_id = ?", id);
        jdbc.update("update finance_recurrences set logo_version = 0 where id = ?", id);
    }

    @Transactional(readOnly = true)
    public Logo logo(UUID userId, UUID id) {
        owns("finance_recurrences", id, userId);
        return jdbc.query("select mime, bytes from finance_recurrence_logos where recurrence_id = ?", (rs, i) -> new Logo(rs.getString(1), rs.getBytes(2)), id)
            .stream().findFirst().orElseThrow(() -> ApiException.notFound("not_found", "No logo"));
    }

    /** Pauses or resumes; resuming never back-fills the charges missed while paused. */
    @Transactional
    public Recurrence setRecurrenceActive(UUID userId, UUID id, boolean on, Instant now) {
        owns("finance_recurrences", id, userId);
        LocalDate today = today(s(userId), now);
        if (on) {
            var r = jdbc.queryForList("select frequency, next_on, day_anchor from finance_recurrences where id = ? and not active", id);
            if (!r.isEmpty()) {
                LocalDate next = ((Date) r.get(0).get("next_on")).toLocalDate();
                String f = (String) r.get(0).get("frequency"); int anchor = (Integer) r.get(0).get("day_anchor");
                int guard = 0;
                while (next.isBefore(today) && guard++ < 1000) next = FinanceRules.nextOccurrence(f, next, anchor);
                jdbc.update("update finance_recurrences set next_on = ? where id = ?", Date.valueOf(next), id);
            }
        }
        jdbc.update("update finance_recurrences set active = ? where id = ?", on, id);
        return recurrences(userId).stream().filter((x) -> x.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional
    public void deleteRecurrence(UUID userId, UUID id) {
        owns("finance_recurrences", id, userId);
        jdbc.update("delete from finance_recurrences where id = ?", id);
    }

    /** Creates every due entry up to today (bounded). Entries made this way give no reward: only the user's own logging does. */
    @Transactional
    public int materializeRecurrences(UUID userId, Instant now) { return materializeRecurrences(userId, today(s(userId), now)); }

    private int materializeRecurrences(UUID userId, LocalDate today) {
        int created = 0;
        var due = jdbc.query("select id, account_id, category_id, kind, amount, note, frequency, next_on, day_anchor, card_id from finance_recurrences where user_id = ? and active and next_on <= ?",
            (rs, i) -> new Object[]{rs.getObject("id"), rs.getObject("account_id"), rs.getObject("category_id"), rs.getString("kind"), rs.getBigDecimal("amount"),
                rs.getString("note"), rs.getString("frequency"), rs.getDate("next_on").toLocalDate(), rs.getInt("day_anchor"), rs.getObject("card_id")}, userId, Date.valueOf(today));
        for (Object[] r : due) {
            LocalDate next = (LocalDate) r[7];
            int guard = 0;
            // on a card: the same route a purchase takes (credit into the invoice of that day, prepaid off its balance); an archived card falls back to the account
            CardService.Route rt = null;
            if (r[9] != null) { try { rt = cards.route(userId, (UUID) r[9]); } catch (ApiException e) { rt = null; } }
            while (!next.isAfter(today) && guard++ < MAX_RECURRENCE_CATCH_UP) {
                boolean credit = rt != null && rt.onCredit() && "EXPENSE".equals(r[3]);
                jdbc.update("insert into finance_transactions (user_id, account_id, category_id, kind, amount, occurred_on, note, recurrence_id, card_id, on_credit, invoice_id) values (?,?,?,?,?,?,?,?,?,?,?)",
                    userId, rt == null ? r[1] : rt.accountId(), r[2], r[3], r[4], Date.valueOf(next), r[5], r[0], rt == null ? null : rt.cardId(), credit,
                    credit ? cards.invoiceFor(userId, rt.cardId(), next) : null);
                created++;
                next = FinanceRules.nextOccurrence((String) r[6], next, (Integer) r[8]);
            }
            jdbc.update("update finance_recurrences set next_on = ? where id = ?", Date.valueOf(next), r[0]);
        }
        cards.autoPay(userId, today);
        return created;
    }

    /* ---------------- summary, budgets ---------------- */
    /** The month's expenses by category, in one query (amount and account currency). */
    private Map<UUID, List<Object[]>> expensesByCategory(UUID userId, MonthRules.Period p) {
        Map<UUID, List<Object[]>> m = new HashMap<>();
        jdbc.query("select t.category_id, t.amount, a.currency from finance_transactions t join finance_accounts a on a.id = t.account_id where t.user_id = ? and t.category_id is not null and t.kind = 'EXPENSE' and " + IN_MONTH,
            rs -> { m.computeIfAbsent((UUID) rs.getObject(1), (k) -> new ArrayList<>()).add(new Object[]{rs.getBigDecimal(2), rs.getString(3)}); },
            userId, p.label(), Date.valueOf(p.start()), Date.valueOf(p.end()));
        return m;
    }

    private BigDecimal spentInMonth(Map<UUID, List<Object[]>> byCategory, UUID categoryId, String targetCur, Map<String, BigDecimal> rates, boolean[] missing) {
        BigDecimal total = BigDecimal.ZERO;
        for (Object[] r : byCategory.getOrDefault(categoryId, List.of())) {
            BigDecimal c = conv((BigDecimal) r[0], (String) r[1], targetCur, rates);
            if (c == null) missing[0] = true; else total = total.add(c);
        }
        return total.setScale(2, RoundingMode.HALF_EVEN);
    }

    @Transactional
    /** One point per month (oldest first): income, expense and the balance at the end of the month, all in the primary currency. */
    public record MonthPoint(String month, BigDecimal income, BigDecimal expense, BigDecimal balance) {}
    /**
     * Today's total across accounts in the primary currency and, per day since `from`: income, expense, and how the total balance moved
     * (a credit purchase moves it only when its invoice is paid; a transfer between accounts doesn't move it; an invoice payment does).
     */
    public record Flow(LocalDate today, BigDecimal total, Map<LocalDate, BigDecimal[]> byDay) {}
    public Flow flowSince(UUID userId, LocalDate from, Instant now) {
        UserSettings us = s(userId);
        String primary = us.getPrimaryCurrency();
        Map<String, BigDecimal> rates = rates();
        BigDecimal total = BigDecimal.ZERO;
        for (Account a : accounts(userId)) {
            if (a.archived()) continue;
            BigDecimal c = conv(a.balance(), a.currency(), primary, rates);
            if (c != null) total = total.add(c);
        }
        Map<LocalDate, BigDecimal[]> by = new HashMap<>();
        for (FlowRow r : flowRows(userId, from, null, primary, rates)) {
            BigDecimal[] v = by.computeIfAbsent(r.day(), k -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO});
            v[0] = v[0].add(r.income()); v[1] = v[1].add(r.expense()); v[2] = v[2].add(r.delta());
        }
        return new Flow(today(us, now), total, by);
    }

    /** One entry, in the primary currency: what it adds to income or expense, and how it moves the total balance on its day. */
    record FlowRow(LocalDate day, String monthOverride, BigDecimal income, BigDecimal expense, BigDecimal delta) {}

    /** Entries of non-archived accounts dated from `from` on (or, with `overrideFrom`, also those set to count in a month from it on). */
    private List<FlowRow> flowRows(UUID userId, LocalDate from, String overrideFrom, String primary, Map<String, BigDecimal> rates) {
        String sql = "select t.kind, t.amount, a.currency, t.occurred_on, t.month_override, t.on_credit, t.to_account_id from finance_transactions t join finance_accounts a on a.id = t.account_id"
            + " where t.user_id = ? and not a.archived and (t.occurred_on >= ?" + (overrideFrom == null ? ")" : " or t.month_override >= ?)");
        Object[] args = overrideFrom == null ? new Object[]{userId, Date.valueOf(from)} : new Object[]{userId, Date.valueOf(from), overrideFrom};
        List<FlowRow> out = new ArrayList<>();
        jdbc.query(sql, (RowCallbackHandler) (rs) -> {
            BigDecimal c = conv(rs.getBigDecimal(2), rs.getString(3), primary, rates);
            if (c == null) return;
            String kind = rs.getString(1);
            boolean credit = rs.getBoolean(6), toAccount = rs.getObject(7) != null;
            BigDecimal z = BigDecimal.ZERO;
            BigDecimal income = "INCOME".equals(kind) ? c : z, expense = "EXPENSE".equals(kind) ? c : z;
            BigDecimal delta = "INCOME".equals(kind) ? c : "EXPENSE".equals(kind) ? (credit ? z : c.negate()) : (toAccount ? z : c.negate());
            String mo = rs.getString(5);
            out.add(new FlowRow(rs.getDate(4).toLocalDate(), mo == null ? null : mo.trim(), income, expense, delta));
        }, args);
        return out;
    }

    /** One point per financial month (oldest first). Income and expense follow the month each entry counts in; the balance is the real one at the month's end. */
    public List<MonthPoint> monthly(UUID userId, int count, Instant now) {
        UserSettings us = s(userId);
        LocalDate today = today(us, now);
        List<MonthRules.Rule> rules = months.rules(userId);
        YearMonth last = MonthRules.labelOf(rules, today), first = last.minusMonths(Math.max(1, Math.min(36, count)) - 1);
        String primary = us.getPrimaryCurrency();
        Map<String, BigDecimal> rates = rates();
        BigDecimal total = BigDecimal.ZERO;
        for (Account a : accounts(userId)) {
            if (a.archived()) continue;
            BigDecimal c = conv(a.balance(), a.currency(), primary, rates);
            if (c != null) total = total.add(c);
        }
        LocalDate from = MonthRules.start(rules, first);
        List<FlowRow> rows = flowRows(userId, from, first.toString(), primary, rates);
        Map<YearMonth, BigDecimal[]> by = new HashMap<>();
        for (FlowRow r : rows) {
            YearMonth m = r.monthOverride() != null ? YearMonth.parse(r.monthOverride()) : MonthRules.labelOf(rules, r.day());
            BigDecimal[] v = by.computeIfAbsent(m, k -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO});
            v[0] = v[0].add(r.income()); v[1] = v[1].add(r.expense());
        }
        // walk back from today's total (it already counts every entry): the balance at a month's end is today's minus what moved it after that day
        List<MonthPoint> out = new ArrayList<>();
        for (YearMonth m = last; !m.isBefore(first); m = m.minusMonths(1)) {
            LocalDate end = MonthRules.period(rules, m).end();
            BigDecimal bal = total;
            for (FlowRow r : rows) if (r.day().isAfter(end)) bal = bal.subtract(r.delta());
            BigDecimal[] v = by.getOrDefault(m, new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO});
            out.add(0, new MonthPoint(m.toString(), v[0].setScale(2, RoundingMode.HALF_EVEN), v[1].setScale(2, RoundingMode.HALF_EVEN), bal.setScale(2, RoundingMode.HALF_EVEN)));
        }
        return out;
    }

    public Summary summary(UUID userId, Instant now) {
        // read once and shared below: settings, month rules and categories used to be fetched again by each step
        UserSettings us = s(userId);
        LocalDate today = today(us, now);
        materializeRecurrences(userId, today);
        List<MonthRules.Rule> rules = months.rules(userId);
        List<Category> allCats = categories(userId);
        settleBudgets(userId, today, rules, allCats);
        MonthRules.Period period = MonthRules.period(rules, MonthRules.labelOf(rules, today));
        String primary = us.getPrimaryCurrency();
        Map<String, BigDecimal> rates = rates();
        boolean[] missing = {false};

        List<Account> accounts = accounts(userId);
        BigDecimal total = BigDecimal.ZERO;
        for (Account a : accounts) {
            if (a.archived()) continue;
            BigDecimal c = conv(a.balance(), a.currency(), primary, rates);
            if (c == null) missing[0] = true; else total = total.add(c);
        }
        BigDecimal income = BigDecimal.ZERO, expense = BigDecimal.ZERO;
        var rows = jdbc.query("select t.kind, t.amount, a.currency from finance_transactions t join finance_accounts a on a.id = t.account_id where t.user_id = ? and t.kind <> 'TRANSFER' and " + IN_MONTH,
            (rs, i) -> new Object[]{rs.getString(1), rs.getBigDecimal(2), rs.getString(3)}, userId, period.label(), Date.valueOf(period.start()), Date.valueOf(period.end()));
        var cap = jdbc.query("select amount, currency from finance_budget where user_id = ?", (rs, i) -> new Object[]{rs.getBigDecimal(1), rs.getString(2)}, userId);
        BigDecimal capSpent = BigDecimal.ZERO;
        for (Object[] r : rows) {
            if (!cap.isEmpty() && "EXPENSE".equals(r[0])) {
                BigDecimal b = conv((BigDecimal) r[1], (String) r[2], (String) cap.get(0)[1], rates);
                if (b == null) missing[0] = true; else capSpent = capSpent.add(b);
            }
            BigDecimal c = conv((BigDecimal) r[1], (String) r[2], primary, rates);
            if (c == null) { missing[0] = true; continue; }
            if ("INCOME".equals(r[0])) income = income.add(c); else expense = expense.add(c);
        }
        BudgetTotal budget = cap.isEmpty() ? null
            : new BudgetTotal(((BigDecimal) cap.get(0)[0]).setScale(2, RoundingMode.HALF_EVEN), (String) cap.get(0)[1], capSpent.setScale(2, RoundingMode.HALF_EVEN));
        // one query feeds both the spending donut (in the primary currency) and the budget lines (in each limit's currency)
        Map<UUID, BigDecimal> bySlice = new LinkedHashMap<>(), byEarning = new LinkedHashMap<>();
        Map<UUID, List<Object[]>> monthSpend = new HashMap<>();
        UUID NONE = new UUID(0, 0);
        jdbc.query("select t.category_id, t.amount, a.currency, t.kind from finance_transactions t join finance_accounts a on a.id = t.account_id where t.user_id = ? and t.kind <> 'TRANSFER' and " + IN_MONTH,
            rs -> {
                UUID cat = (UUID) rs.getObject(1);
                BigDecimal amount = rs.getBigDecimal(2);
                String cur = rs.getString(3);
                boolean spent = "EXPENSE".equals(rs.getString(4));
                if (spent && cat != null) monthSpend.computeIfAbsent(cat, (k) -> new ArrayList<>()).add(new Object[]{amount, cur});
                BigDecimal c = conv(amount, cur, primary, rates);
                if (c != null) (spent ? bySlice : byEarning).merge(cat == null ? NONE : cat, c, BigDecimal::add);
            }, userId, period.label(), Date.valueOf(period.start()), Date.valueOf(period.end()));
        List<Slice> spending = slices(bySlice, allCats, NONE), earning = slices(byEarning, allCats, NONE);
        List<BudgetLine> budgets = new ArrayList<>();
        for (Category c : allCats) {
            if (c.monthlyLimit() == null) continue;
            budgets.add(new BudgetLine(c.id(), c.name(), c.icon(), c.monthlyLimit(), c.limitCurrency(), spentInMonth(monthSpend, c.id(), c.limitCurrency(), rates, missing)));
        }
        return new Summary(today.toString(), period.label(), primary, total.setScale(2, RoundingMode.HALF_EVEN), income.setScale(2, RoundingMode.HALF_EVEN),
            expense.setScale(2, RoundingMode.HALF_EVEN), streak(userId, today), missing[0], accounts, budgets, goals(userId), spending, period, earning, budget);
    }

    /** Sets the month's ceiling; no amount removes it. */
    @Transactional
    public void setBudget(UUID userId, BudgetInput in) {
        if (in.amount() == null) { jdbc.update("delete from finance_budget where user_id = ?", userId); return; }
        positive(in.amount()); cur(in.currency());
        jdbc.update("insert into finance_budget (user_id, amount, currency) values (?,?,?) on conflict (user_id) do update set amount = excluded.amount, currency = excluded.currency",
            userId, money(in.amount()), in.currency());
    }

    private static List<Slice> slices(Map<UUID, BigDecimal> by, List<Category> cats, UUID none) {
        List<Slice> out = new ArrayList<>();
        by.forEach((id, amt) -> {
            Category c = cats.stream().filter((x) -> x.id().equals(id)).findFirst().orElse(null);
            out.add(new Slice(id.equals(none) || c == null ? null : id, c == null ? "" : c.name(), c == null ? "tag" : c.icon(), c == null ? "#8a8380" : c.color(), amt.setScale(2, RoundingMode.HALF_EVEN)));
        });
        out.sort((x, y) -> y.amount().compareTo(x.amount()));
        return out;
    }

    /** Rewards each category that stayed under its limit in the previous month (once), only if that month had entries. */
    @Transactional
    public int settleBudgets(UUID userId, LocalDate today) { return settleBudgets(userId, today, months.rules(userId), categories(userId)); }

    private int settleBudgets(UUID userId, LocalDate today, List<MonthRules.Rule> rules, List<Category> cats) {
        MonthRules.Period prev = MonthRules.period(rules, MonthRules.labelOf(rules, today).minusMonths(1));
        Map<String, BigDecimal> rates = rates();
        int rewarded = 0;
        Integer had = jdbc.queryForObject("select count(*) from finance_transactions t where t.user_id = ? and t.kind <> 'TRANSFER' and " + IN_MONTH, Integer.class,
            userId, prev.label(), Date.valueOf(prev.start()), Date.valueOf(prev.end()));
        if (had == null || had == 0) return 0;
        Set<UUID> paid = new HashSet<>(jdbc.queryForList("select category_id from finance_budget_reward where user_id = ? and month = ?", UUID.class, userId, prev.label()));
        Map<UUID, List<Object[]>> prevSpend = null;
        for (Category c : cats) {
            if (c.monthlyLimit() == null || paid.contains(c.id())) continue;
            if (prevSpend == null) prevSpend = expensesByCategory(userId, prev);
            boolean[] missing = {false};
            BigDecimal spent = spentInMonth(prevSpend, c.id(), c.limitCurrency(), rates, missing);
            if (missing[0] || !FinanceRules.withinBudget(spent, c.monthlyLimit())) continue;
            int ins = jdbc.update("insert into finance_budget_reward (user_id, category_id, month) values (?,?,?) on conflict do nothing", userId, c.id(), prev.label());
            if (ins == 0) continue;
            gamification.award(userId, Module.FINANCE, 4, 15, "finance.budget." + prev.label(), today);
            rewarded++;
        }
        return rewarded;
    }

    /** Slow penalty for days without logging, once per day (called by the tick). */
    @Transactional
    public int applyStreakPenalties(Instant now) {
        int n = 0;
        for (UUID userId : jdbc.queryForList("select distinct user_id from finance_transactions", UUID.class)) {
            UserSettings us = s(userId);
            LocalDate today = today(us, now);
            LocalDate last = jdbc.queryForObject("select max(occurred_on) from finance_transactions where user_id = ? and kind <> 'TRANSFER' and coalesce(installment_no, 1) = 1", LocalDate.class, userId);
            if (last == null) continue;
            int missed = (int) DayCalendar.daysBetween(last, today) - 1; // today is still open
            if (missed <= 0) continue;
            if (jdbc.update("insert into finance_penalty_log (user_id, day) values (?, ?) on conflict do nothing", userId, Date.valueOf(today)) == 0) continue;
            var p = gamification.penalize(userId, Module.FINANCE, missed, "finance.no-log", today, Math.max(1, gamification.dailyPenaltyCap(userId) / 2));
            if (p.tokens() < 0) n++;
        }
        return n;
    }

    /* ---------------- import ---------------- */
    @Transactional(readOnly = true)
    public List<ImportRow> importPreview(UUID userId, UUID accountId, String text) {
        owns("finance_accounts", accountId, userId);
        List<FinanceImport.Row> rows;
        try { rows = FinanceImport.parse(text); } catch (IllegalArgumentException e) { throw ApiException.badRequest("import_invalid", e.getMessage()); }
        List<ImportRow> out = new ArrayList<>();
        for (var r : rows) {
            if (r.amount().signum() == 0) continue;
            String h = FinanceImport.hash(accountId, r);
            Integer dup = jdbc.queryForObject("select count(*) from finance_transactions where user_id = ? and import_hash = ?", Integer.class, userId, h);
            out.add(new ImportRow(r.date().toString(), r.description(), r.amount().abs(), r.amount().signum() < 0 ? "EXPENSE" : "INCOME", h, dup != null && dup > 0));
        }
        return out;
    }

    @Transactional
    public int importConfirm(UUID userId, UUID accountId, List<ImportItem> items) {
        owns("finance_accounts", accountId, userId);
        if (items == null || items.size() > FinanceImport.MAX_ROWS) throw ApiException.badRequest("validation", "Invalid import");
        int n = 0;
        for (ImportItem it : items) {
            kind2(it.kind()); positive(it.amount());
            if (it.hash() == null || !it.hash().matches("[0-9a-f]{64}")) throw ApiException.badRequest("validation", "Invalid import row");
            checkRefs(userId, accountId, it.categoryId(), it.kind());
            n += jdbc.update("insert into finance_transactions (user_id, account_id, category_id, kind, amount, occurred_on, note, import_hash) values (?,?,?,?,?,?,?,?) on conflict do nothing",
                userId, accountId, it.categoryId(), it.kind(), money(it.amount()), Date.valueOf(date(it.date(), "date")),
                it.description() == null ? "" : it.description().trim().substring(0, Math.min(200, it.description().trim().length())), it.hash());
        }
        return n; // imports give no reward: only entries made by hand do
    }
}
