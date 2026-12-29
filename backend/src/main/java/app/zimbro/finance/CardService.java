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

/**
 * Cards linked to an account. Debit: entries come straight off the account. Prepaid: its own balance (a hidden PREPAID account) topped up
 * from the account. Credit: purchases go into invoices and only lower the account when the invoice is paid.
 * Invoices are stored as they are first needed; once a period has passed its dates stay as they were, even if the card's days change.
 */
@Service
public class CardService {
    static final Set<String> KINDS = Set.of("CREDIT", "DEBIT", "PREPAID");
    static final Set<String> NETWORKS = Set.of("VISA", "MASTERCARD", "ELO", "AMEX", "HIPERCARD", "OTHER");

    private final JdbcTemplate jdbc;
    private final UserSettingsRepository settings;
    private final FinancialMonth months;

    public CardService(JdbcTemplate jdbc, UserSettingsRepository settings, FinancialMonth months) {
        this.jdbc = jdbc; this.settings = settings; this.months = months;
    }

    /** current: the invoice today's purchases go into (credit only). used: what unpaid invoices add up to. balance: a prepaid card's money. */
    public record Card(UUID id, UUID accountId, UUID walletAccountId, String name, String kind, Integer closingDay, Integer dueDay, BigDecimal limit,
                       String color, boolean autoPay, boolean archived, String currency, Invoice current, BigDecimal used, BigDecimal balance,
                       String institution, String network, String last4) {}
    public record CardInput(UUID accountId, String name, String kind, Integer closingDay, Integer dueDay, BigDecimal limit, String color, Boolean autoPay,
                            String institution, String network, String last4) {}
    /** closesOn: the day after the period ends. total: purchases minus refunds. closed: the period is over. */
    public record Invoice(UUID id, UUID cardId, String start, String end, String closesOn, String dueOn, String paidOn, BigDecimal total, boolean closed) {}
    public record InvoiceDetail(Invoice invoice, UUID previousId, UUID nextId, List<FinanceService.Tx> entries) {}
    /** Where an entry paid with a card goes. */
    public record Route(UUID accountId, boolean onCredit, String kind, UUID cardId) {}

    private LocalDate today(UUID userId, Instant now) {
        UserSettings s = settings.findById(userId).orElseThrow(() -> ApiException.notFound("no_settings", "No settings"));
        return DayCalendar.today(now, ZoneId.of(s.getTimezone()), s.getDayStartTime());
    }

    private record Row(UUID id, UUID accountId, UUID walletId, String name, String kind, Integer closingDay, Integer dueDay, BigDecimal limit,
                       String color, boolean autoPay, boolean archived, String currency, String institution, String network, String last4) {}

    private List<Row> rows(UUID userId, UUID onlyId) {
        String sql = "select c.id, c.account_id, c.wallet_account_id, c.name, c.kind, c.closing_day, c.due_day, c.limit_amount, c.color, c.auto_pay, c.archived, a.currency, c.institution, c.network, c.last4"
            + " from finance_cards c join finance_accounts a on a.id = c.account_id where c.user_id = ?" + (onlyId == null ? "" : " and c.id = ?")
            + " order by c.archived, c.position, c.created_at";
        Object[] args = onlyId == null ? new Object[]{userId} : new Object[]{userId, onlyId};
        return jdbc.query(sql, (rs, i) -> new Row((UUID) rs.getObject(1), (UUID) rs.getObject(2), (UUID) rs.getObject(3), rs.getString(4), rs.getString(5),
            (Integer) rs.getObject(6), (Integer) rs.getObject(7), rs.getBigDecimal(8), rs.getString(9), rs.getBoolean(10), rs.getBoolean(11), rs.getString(12),
            rs.getString(13), rs.getString(14), rs.getString(15)), args);
    }

    private Row row(UUID userId, UUID id) {
        return rows(userId, id).stream().findFirst().orElseThrow(() -> ApiException.notFound("not_found", "Card not found"));
    }

    /* ---------------- cards ---------------- */
    @Transactional
    public List<Card> cards(UUID userId, Instant now) {
        LocalDate today = today(userId, now);
        List<Card> out = new ArrayList<>();
        for (Row r : rows(userId, null)) out.add(card(r, today));
        return out;
    }

    private Card card(Row r, LocalDate today) {
        Invoice current = null;
        BigDecimal used = null, balance = null;
        if ("CREDIT".equals(r.kind()) && !r.archived()) {
            current = invoice(invoiceFor(r, today));
            used = jdbc.queryForObject("select coalesce(sum(case when t.kind = 'INCOME' then -t.amount else t.amount end), 0) from finance_transactions t"
                + " join finance_invoices i on i.id = t.invoice_id where t.card_id = ? and t.on_credit and i.paid_on is null", BigDecimal.class, r.id());
        }
        if ("PREPAID".equals(r.kind()) && r.walletId() != null) balance = walletBalance(r.walletId());
        return new Card(r.id(), r.accountId(), r.walletId(), r.name(), r.kind(), r.closingDay(), r.dueDay(), r.limit(), r.color(), r.autoPay(), r.archived(),
            r.currency(), current, used == null ? null : used.setScale(2, RoundingMode.HALF_EVEN), balance == null ? null : balance.setScale(2, RoundingMode.HALF_EVEN),
            r.institution(), r.network(), r.last4());
    }

    private BigDecimal walletBalance(UUID walletId) {
        return jdbc.queryForObject("""
            select coalesce((select sum(case when kind = 'INCOME' then amount else -amount end) from finance_transactions where account_id = ?), 0)
                 + coalesce((select sum(amount) from finance_transactions where to_account_id = ?), 0)""", BigDecimal.class, walletId, walletId);
    }

    private void validate(UUID userId, CardInput in, String kind) {
        if (in.name() == null || in.name().isBlank() || in.name().trim().length() > 60) throw ApiException.badRequest("validation", "Invalid name");
        if (!KINDS.contains(kind)) throw ApiException.badRequest("validation", "Invalid kind");
        if (in.accountId() == null) throw ApiException.badRequest("validation", "Pick an account");
        if (in.network() != null && !in.network().isBlank() && !NETWORKS.contains(in.network())) throw ApiException.badRequest("validation", "Invalid network");
        if (in.last4() != null && !in.last4().isBlank() && !in.last4().matches("[0-9]{4}")) throw ApiException.badRequest("validation", "Last digits must be 4 numbers");
        if (in.institution() != null && !in.institution().isBlank() && !in.institution().matches("[a-z0-9]{1,24}")) throw ApiException.badRequest("validation", "Invalid bank");
        Integer n = jdbc.queryForObject("select count(*) from finance_accounts where id = ? and user_id = ? and kind <> 'PREPAID'", Integer.class, in.accountId(), userId);
        if (n == null || n == 0) throw ApiException.notFound("not_found", "Account not found");
        if ("CREDIT".equals(kind)) {
            if (in.closingDay() == null || in.closingDay() < 1 || in.closingDay() > 31 || in.dueDay() == null || in.dueDay() < 1 || in.dueDay() > 31)
                throw ApiException.badRequest("validation", "Pick closing and due days from 1 to 31");
            if (in.limit() != null && (in.limit().signum() <= 0 || in.limit().precision() - in.limit().scale() > 15)) throw ApiException.badRequest("validation", "Invalid limit");
        }
    }

    private static String blank(String v) { return v == null || v.isBlank() ? null : v.trim(); }

    private static String color(String c) { return c == null || !c.matches("#[0-9a-fA-F]{6}") ? "#8a8380" : c.toLowerCase(); }

    @Transactional
    public Card create(UUID userId, CardInput in, Instant now) {
        String kind = in.kind() == null ? "" : in.kind();
        validate(userId, in, kind);
        boolean credit = "CREDIT".equals(kind);
        UUID wallet = null;
        if ("PREPAID".equals(kind)) {
            String currency = jdbc.queryForObject("select currency from finance_accounts where id = ?", String.class, in.accountId());
            wallet = jdbc.queryForObject("insert into finance_accounts (user_id, name, kind, currency, initial_balance, position) values (?,?,'PREPAID',?,0,999) returning id",
                UUID.class, userId, in.name().trim(), currency);
        }
        UUID id = jdbc.queryForObject("insert into finance_cards (user_id, account_id, wallet_account_id, name, kind, closing_day, due_day, limit_amount, color, auto_pay, institution, network, last4, position)"
                + " values (?,?,?,?,?,?,?,?,?,?,?,?,?, (select coalesce(max(position),0)+1 from finance_cards where user_id = ?)) returning id",
            UUID.class, userId, in.accountId(), wallet, in.name().trim(), kind, credit ? in.closingDay() : null, credit ? in.dueDay() : null,
            credit ? in.limit() : null, color(in.color()), credit && Boolean.TRUE.equals(in.autoPay()),
            blank(in.institution()), blank(in.network()), blank(in.last4()), userId);
        return card(row(userId, id), today(userId, now));
    }

    private int entriesOf(Row r) {
        Integer n = jdbc.queryForObject("select count(*) from finance_transactions where card_id = ?" + (r.walletId() == null ? "" : " or account_id = ? or to_account_id = ?"),
            Integer.class, r.walletId() == null ? new Object[]{r.id()} : new Object[]{r.id(), r.walletId(), r.walletId()});
        return n == null ? 0 : n;
    }

    /**
     * Edits a card without breaking anything already recorded: the type changes only while the card has no entries; the account only for one
     * in the same currency (the card's entries move with it); new closing or due days re-cut the open invoice and the ones after it,
     * while invoices whose period has passed keep their dates. If months follow this card, they follow the new day from next month on.
     */
    @Transactional
    public Card update(UUID userId, UUID id, CardInput in, Instant now) {
        Row old = row(userId, id);
        LocalDate today = today(userId, now);
        String kind = in.kind() == null ? old.kind() : in.kind();
        validate(userId, in, kind);
        if (!kind.equals(old.kind()) && entriesOf(old) > 0) throw ApiException.conflict("card_in_use", "The type can't change once the card has entries");
        if (!kind.equals(old.kind())) {
            // no entries yet: changing type is just starting over with the new one
            if ("PREPAID".equals(old.kind()) && old.walletId() != null) {
                jdbc.update("update finance_cards set wallet_account_id = null where id = ?", id);
                jdbc.update("delete from finance_accounts where id = ?", old.walletId());
            }
            jdbc.update("delete from finance_invoices where card_id = ?", id);
            if ("PREPAID".equals(kind)) {
                String currency = jdbc.queryForObject("select currency from finance_accounts where id = ?", String.class, in.accountId());
                UUID wallet = jdbc.queryForObject("insert into finance_accounts (user_id, name, kind, currency, initial_balance, position) values (?,?,'PREPAID',?,0,999) returning id",
                    UUID.class, userId, in.name().trim(), currency);
                jdbc.update("update finance_cards set wallet_account_id = ? where id = ?", wallet, id);
            }
        }
        if (!in.accountId().equals(old.accountId())) {
            String cur = jdbc.queryForObject("select currency from finance_accounts where id = ?", String.class, in.accountId());
            if (!cur.equals(old.currency()) && entriesOf(old) > 0) throw ApiException.conflict("currency_mismatch", "Pick an account in the same currency");
            jdbc.update("update finance_transactions set account_id = ? where card_id = ? and account_id = ?", in.accountId(), id, old.accountId());
            if (old.walletId() != null) jdbc.update("update finance_accounts set currency = ? where id = ? and not exists (select 1 from finance_transactions where account_id = ? or to_account_id = ?)",
                cur, old.walletId(), old.walletId(), old.walletId());
        }
        boolean credit = "CREDIT".equals(kind);
        jdbc.update("update finance_cards set account_id = ?, name = ?, kind = ?, closing_day = ?, due_day = ?, limit_amount = ?, color = ?, auto_pay = ?, institution = ?, network = ?, last4 = ? where id = ?",
            in.accountId(), in.name().trim(), kind, credit ? in.closingDay() : null, credit ? in.dueDay() : null, credit ? in.limit() : null, color(in.color()),
            credit && Boolean.TRUE.equals(in.autoPay()), blank(in.institution()), blank(in.network()), blank(in.last4()), id);
        if (old.walletId() != null) jdbc.update("update finance_accounts set name = ? where id = ?", in.name().trim(), old.walletId());
        if (credit && kind.equals(old.kind()) && (!Objects.equals(old.closingDay(), in.closingDay()) || !Objects.equals(old.dueDay(), in.dueDay())))
            recut(row(userId, id), today);
        months.cardChanged(userId, id, credit ? in.closingDay() : null, credit ? in.dueDay() : null, today);
        return card(row(userId, id), today);
    }

    /** New days: invoices still to come are dropped and re-made, the open one keeps its start and gets the new end; past ones stay. */
    private void recut(Row r, LocalDate today) {
        jdbc.update("delete from finance_invoices where card_id = ? and period_start > ? and paid_on is null", r.id(), Date.valueOf(today));
        var open = jdbc.query("select id, period_start from finance_invoices where card_id = ? and period_start <= ? and period_end >= ? and paid_on is null",
            (rs, i) -> new Object[]{rs.getObject(1), rs.getDate(2).toLocalDate()}, r.id(), Date.valueOf(today), Date.valueOf(today));
        LocalDate from = today;
        if (!open.isEmpty()) {
            LocalDate end = CardRules.periodOf(r.closingDay(), today).end();
            jdbc.update("update finance_invoices set period_end = ?, due_on = ? where id = ?", Date.valueOf(end), Date.valueOf(CardRules.dueOf(end, r.dueDay())), open.get(0)[0]);
            from = (LocalDate) open.get(0)[1];
        }
        // closed but unpaid invoices keep their period; only their due date follows the new due day if it hasn't passed
        jdbc.query("select id, period_end from finance_invoices where card_id = ? and paid_on is null and due_on > ?", rs -> {
            jdbc.update("update finance_invoices set due_on = ? where id = ?", Date.valueOf(CardRules.dueOf(rs.getDate(2).toLocalDate(), r.dueDay())), rs.getObject(1));
        }, r.id(), Date.valueOf(today));
        reassign(r, from);
    }

    /** Puts every credit entry of the card dated from `from` on (or left without an invoice) into the invoice it now belongs to. */
    private void reassign(Row r, LocalDate from) {
        var txs = jdbc.query("select t.id, t.occurred_on from finance_transactions t left join finance_invoices i on i.id = t.invoice_id"
                + " where t.card_id = ? and t.on_credit and (t.invoice_id is null or (t.occurred_on >= ? and i.paid_on is null)) order by t.occurred_on",
            (rs, i) -> new Object[]{rs.getObject(1), rs.getDate(2).toLocalDate()}, r.id(), Date.valueOf(from));
        for (Object[] t : txs) jdbc.update("update finance_transactions set invoice_id = ? where id = ?", invoiceFor(r, (LocalDate) t[1]), t[0]);
    }

    /** A card with entries is archived (its history stays); one without is removed. */
    @Transactional
    public void delete(UUID userId, UUID id, Instant now) {
        Row r = row(userId, id);
        if (entriesOf(r) > 0) {
            jdbc.update("update finance_cards set archived = true where id = ?", id);
            if (r.walletId() != null) jdbc.update("update finance_accounts set archived = true where id = ?", r.walletId());
        } else {
            jdbc.update("delete from finance_cards where id = ?", id);
            if (r.walletId() != null) jdbc.update("delete from finance_accounts where id = ?", r.walletId());
        }
        months.cardChanged(userId, id, null, null, today(userId, now));
    }

    @Transactional
    public Card topUp(UUID userId, UUID id, BigDecimal amount, Instant now) {
        Row r = row(userId, id);
        if (!"PREPAID".equals(r.kind()) || r.walletId() == null || r.archived()) throw ApiException.badRequest("validation", "Only a prepaid card can be topped up");
        if (amount == null || amount.signum() <= 0 || amount.precision() - amount.scale() > 15) throw ApiException.badRequest("validation", "Amount must be positive");
        LocalDate today = today(userId, now);
        jdbc.update("insert into finance_transactions (user_id, account_id, to_account_id, card_id, kind, amount, occurred_on, note) values (?,?,?,?, 'TRANSFER', ?, ?, ?)",
            userId, r.accountId(), r.walletId(), id, amount.setScale(8, RoundingMode.HALF_EVEN), Date.valueOf(today), r.name());
        return card(row(userId, id), today);
    }

    /* ---------------- entries paid with a card ---------------- */
    /** Where an entry paid with this card is recorded. Installments only on credit. */
    public Route route(UUID userId, UUID cardId) {
        Row r = row(userId, cardId);
        if (r.archived()) throw ApiException.badRequest("card_archived", "This card is archived");
        return switch (r.kind()) {
            case "CREDIT" -> new Route(r.accountId(), true, r.kind(), r.id());
            case "PREPAID" -> new Route(r.walletId(), false, r.kind(), r.id());
            default -> new Route(r.accountId(), false, r.kind(), r.id());
        };
    }

    /** The invoice a credit purchase on `day` goes into: the one its date falls in, or the next unpaid one if that is already paid. */
    public UUID invoiceFor(UUID userId, UUID cardId, LocalDate day) { return invoiceFor(row(userId, cardId), day); }

    private UUID invoiceFor(Row r, LocalDate day) {
        UUID id = ensure(r, day);
        for (int guard = 0; guard < 60; guard++) {
            var paid = jdbc.query("select paid_on is not null, period_end from finance_invoices where id = ?", (rs, i) -> new Object[]{rs.getBoolean(1), rs.getDate(2).toLocalDate()}, id).get(0);
            if (!(Boolean) paid[0]) return id;
            id = ensure(r, ((LocalDate) paid[1]).plusDays(1));
        }
        return id;
    }

    /** The stored invoice covering `day`, or a new one cut by the card's rule and fitted between the stored ones around it. */
    private UUID ensure(Row r, LocalDate day) {
        var found = jdbc.queryForList("select id from finance_invoices where card_id = ? and period_start <= ? and period_end >= ?", UUID.class, r.id(), Date.valueOf(day), Date.valueOf(day));
        if (!found.isEmpty()) return found.get(0);
        CardRules.Cut cut = CardRules.periodOf(r.closingDay(), day);
        LocalDate start = cut.start(), end = cut.end();
        var prevEnd = jdbc.queryForList("select max(period_end) from finance_invoices where card_id = ? and period_end < ?", java.sql.Date.class, r.id(), Date.valueOf(day));
        if (!prevEnd.isEmpty() && prevEnd.get(0) != null && !prevEnd.get(0).toLocalDate().isBefore(start)) start = prevEnd.get(0).toLocalDate().plusDays(1);
        var nextStart = jdbc.queryForList("select min(period_start) from finance_invoices where card_id = ? and period_start > ?", java.sql.Date.class, r.id(), Date.valueOf(day));
        if (!nextStart.isEmpty() && nextStart.get(0) != null && !nextStart.get(0).toLocalDate().isAfter(end)) end = nextStart.get(0).toLocalDate().minusDays(1);
        return jdbc.queryForObject("insert into finance_invoices (card_id, period_start, period_end, due_on) values (?,?,?,?) returning id", UUID.class,
            r.id(), Date.valueOf(start), Date.valueOf(end), Date.valueOf(CardRules.dueOf(end, r.dueDay())));
    }

    /* ---------------- invoices ---------------- */
    private Invoice invoice(UUID id) {
        return jdbc.query("""
            select i.id, i.card_id, i.period_start, i.period_end, i.due_on, i.paid_on,
                   coalesce((select sum(case when t.kind = 'INCOME' then -t.amount else t.amount end) from finance_transactions t where t.invoice_id = i.id and t.on_credit), 0)
              from finance_invoices i where i.id = ?""", (rs, n) -> {
            LocalDate end = rs.getDate(4).toLocalDate();
            return new Invoice((UUID) rs.getObject(1), (UUID) rs.getObject(2), rs.getDate(3).toString(), end.toString(), end.plusDays(1).toString(),
                rs.getDate(5).toString(), rs.getDate(6) == null ? null : rs.getDate(6).toString(), rs.getBigDecimal(7).setScale(2, RoundingMode.HALF_EVEN), false);
        }, id).get(0);
    }

    private Invoice withClosed(Invoice i, LocalDate today) {
        return new Invoice(i.id(), i.cardId(), i.start(), i.end(), i.closesOn(), i.dueOn(), i.paidOn(), i.total(), LocalDate.parse(i.end()).isBefore(today));
    }

    private UUID ownedInvoice(UUID userId, UUID invoiceId) {
        var card = jdbc.queryForList("select i.card_id from finance_invoices i join finance_cards c on c.id = i.card_id where i.id = ? and c.user_id = ?", UUID.class, invoiceId, userId);
        if (card.isEmpty()) throw ApiException.notFound("not_found", "Invoice not found");
        return card.get(0);
    }

    /** One invoice with its entries: the given one, or the one today falls in; with the ids of the ones before and after, to step through. */
    @Transactional
    public InvoiceDetail invoiceDetail(UUID userId, UUID cardId, UUID invoiceId, Instant now, java.util.function.Function<UUID, List<FinanceService.Tx>> entries) {
        Row r = row(userId, cardId);
        if (!"CREDIT".equals(r.kind())) throw ApiException.badRequest("validation", "Only credit cards have invoices");
        LocalDate today = today(userId, now);
        UUID id = invoiceId;
        if (id == null) id = invoiceFor(r, today);
        else if (!cardId.equals(ownedInvoice(userId, id))) throw ApiException.notFound("not_found", "Invoice not found");
        Invoice inv = withClosed(invoice(id), today);
        var prev = jdbc.queryForList("select id from finance_invoices where card_id = ? and period_start < ? order by period_start desc limit 1", UUID.class, cardId, Date.valueOf(LocalDate.parse(inv.start())));
        var next = jdbc.queryForList("select id from finance_invoices where card_id = ? and period_start > ? order by period_start limit 1", UUID.class, cardId, Date.valueOf(LocalDate.parse(inv.start())));
        UUID nextId = next.isEmpty() ? (LocalDate.parse(inv.end()).isBefore(today.plusYears(4)) ? ensure(r, LocalDate.parse(inv.end()).plusDays(1)) : null) : next.get(0);
        return new InvoiceDetail(inv, prev.isEmpty() ? null : prev.get(0), nextId, entries.apply(id));
    }

    /** Pays the whole invoice from the linked account (a transfer: it lowers the balance but isn't counted as spending again). */
    @Transactional
    public Invoice pay(UUID userId, UUID invoiceId, Instant now) {
        UUID cardId = ownedInvoice(userId, invoiceId);
        return payOn(userId, row(userId, cardId), invoiceId, today(userId, now), today(userId, now));
    }

    private Invoice payOn(UUID userId, Row r, UUID invoiceId, LocalDate day, LocalDate today) {
        Invoice inv = invoice(invoiceId);
        if (inv.paidOn() != null) throw ApiException.conflict("already_paid", "This invoice is already paid");
        if (inv.total().signum() <= 0) throw ApiException.badRequest("empty_invoice", "Nothing to pay on this invoice");
        UUID tx = jdbc.queryForObject("insert into finance_transactions (user_id, account_id, card_id, kind, amount, occurred_on, note) values (?,?,?, 'TRANSFER', ?, ?, ?) returning id",
            UUID.class, userId, r.accountId(), r.id(), inv.total().setScale(8, RoundingMode.HALF_EVEN), Date.valueOf(day), r.name());
        jdbc.update("update finance_invoices set paid_on = ?, payment_tx_id = ? where id = ?", Date.valueOf(day), tx, invoiceId);
        return withClosed(invoice(invoiceId), today);
    }

    /** Takes the payment back: the money returns to the account and the invoice is open again. */
    @Transactional
    public Invoice unpay(UUID userId, UUID invoiceId, Instant now) {
        ownedInvoice(userId, invoiceId);
        var tx = jdbc.queryForList("select payment_tx_id from finance_invoices where id = ?", UUID.class, invoiceId);
        jdbc.update("update finance_invoices set paid_on = null, payment_tx_id = null where id = ?", invoiceId);
        if (!tx.isEmpty() && tx.get(0) != null) jdbc.update("delete from finance_transactions where id = ?", tx.get(0));
        return withClosed(invoice(invoiceId), today(userId, now));
    }

    /** The payment entry was deleted from the list: the invoice it paid is open again. */
    public void paymentDeleted(UUID txId) { jdbc.update("update finance_invoices set paid_on = null, payment_tx_id = null where payment_tx_id = ?", txId); }

    /** Cards set to pay themselves: every unpaid invoice due by today is paid on its due date. */
    @Transactional
    public int autoPay(UUID userId, LocalDate today) {
        int n = 0;
        for (Row r : rows(userId, null)) {
            if (!"CREDIT".equals(r.kind()) || !r.autoPay() || r.archived()) continue;
            var due = jdbc.query("select id, due_on from finance_invoices where card_id = ? and paid_on is null and due_on <= ? order by due_on",
                (rs, i) -> new Object[]{rs.getObject(1), rs.getDate(2).toLocalDate()}, r.id(), Date.valueOf(today));
            for (Object[] d : due) {
                if (invoice((UUID) d[0]).total().signum() <= 0) continue;
                payOn(userId, r, (UUID) d[0], (LocalDate) d[1], today);
                n++;
            }
        }
        return n;
    }
}
