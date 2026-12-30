package app.zimbro.finance;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Cards, invoices, installments and the financial month, end to end. */
@Testcontainers
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class CardIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    static final HttpClient http = HttpClient.newHttpClient();
    static final ObjectMapper JSON = new ObjectMapper();
    static String access, other, account, card, today;

    HttpResponse<String> send(String method, String path, String body, String token) throws Exception {
        var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
            .method(method, body == null ? BodyPublishers.noBody() : BodyPublishers.ofString(body)).header("Content-Type", "application/json");
        if (token != null) b.header("Authorization", "Bearer " + token);
        return http.send(b.build(), BodyHandlers.ofString());
    }
    JsonNode ok(String method, String path, String body) throws Exception {
        var r = send(method, path, body, access);
        assertTrue(r.statusCode() < 300, method + " " + path + " -> " + r.statusCode() + " " + r.body());
        return r.body().isEmpty() ? null : JSON.readTree(r.body());
    }
    int status(String method, String path, String body) throws Exception { return send(method, path, body, access).statusCode(); }
    String register(String email) throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"" + email + "\",\"password\":\"senha-forte-1\",\"displayName\":\"G\",\"language\":\"pt-BR\"}", null);
        assertEquals(200, r.statusCode(), r.body());
        return JSON.readTree(r.body()).path("accessToken").asText();
    }
    BigDecimal balance(String accountId) throws Exception {
        for (JsonNode a : ok("GET", "/api/finance/accounts", null)) if (a.path("id").asText().equals(accountId)) return a.path("balance").decimalValue();
        throw new AssertionError("no account " + accountId);
    }
    JsonNode cardNode(String id) throws Exception {
        for (JsonNode c : ok("GET", "/api/finance/cards", null)) if (c.path("id").asText().equals(id)) return c;
        throw new AssertionError("no card " + id);
    }
    JsonNode buy(String body) throws Exception { return ok("POST", "/api/finance/transactions", body).path("tx"); }
    String tx(String date, String amount, String extra) {
        return "{\"kind\":\"EXPENSE\",\"amount\":" + amount + ",\"date\":\"" + date + "\",\"note\":\"x\",\"cardId\":\"" + card + "\"" + extra + "}";
    }
    long entriesIn(String month) throws Exception { return ok("GET", "/api/finance/transactions?month=" + month, null).size(); }

    @Test @Order(1)
    void aCreditPurchaseWaitsForTheInvoiceAndCountsOnce() throws Exception {
        access = register("cards@example.com");
        other = register("cards-other@example.com");
        account = ok("POST", "/api/finance/accounts", "{\"name\":\"Banco\",\"kind\":\"CHECKING\",\"currency\":\"BRL\",\"initialBalance\":1000}").path("id").asText();
        assertEquals(400, status("POST", "/api/finance/cards", "{\"accountId\":\"" + account + "\",\"name\":\"Crédito\",\"kind\":\"CREDIT\",\"closingDay\":40,\"dueDay\":12}"));
        card = ok("POST", "/api/finance/cards", "{\"accountId\":\"" + account + "\",\"name\":\"Crédito\",\"kind\":\"CREDIT\",\"closingDay\":5,\"dueDay\":12,\"limit\":5000}").path("id").asText();
        today = ok("GET", "/api/finance/summary", null).path("today").asText();

        // 3 April with closing on the 5th: the invoice from 5 Mar to 4 Apr, due 12 Apr
        JsonNode t = buy(tx("2025-04-03", "300", ""));
        assertTrue(t.path("onCredit").asBoolean());
        JsonNode inv = ok("GET", "/api/finance/cards/" + card + "/invoice?invoice=" + t.path("invoiceId").asText(), null).path("invoice");
        assertEquals("2025-03-05", inv.path("start").asText());
        assertEquals("2025-04-04", inv.path("end").asText());
        assertEquals("2025-04-12", inv.path("dueOn").asText());
        assertEquals(0, new BigDecimal("300").compareTo(inv.path("total").decimalValue()));
        // the bank balance waits for the payment
        assertEquals(0, new BigDecimal("1000").compareTo(balance(account)));
        assertEquals(0, new BigDecimal("300").compareTo(cardNode(card).path("used").decimalValue()));

        ok("POST", "/api/finance/invoices/" + inv.path("id").asText() + "/pay", null);
        assertEquals(0, new BigDecimal("700").compareTo(balance(account)));
        assertEquals(409, status("POST", "/api/finance/invoices/" + inv.path("id").asText() + "/pay", null));
        // a purchase dated inside a paid invoice goes into the next one
        JsonNode late = buy(tx("2025-04-01", "10", ""));
        assertNotEquals(inv.path("id").asText(), late.path("invoiceId").asText());
        ok("DELETE", "/api/finance/transactions/" + late.path("id").asText(), null);

        // a purchase today, paid today: this month's spending counts it once (the payment is a transfer, not spending)
        JsonNode now = buy(tx(today, "50", ""));
        ok("POST", "/api/finance/invoices/" + now.path("invoiceId").asText() + "/pay", null);
        assertEquals(0, new BigDecimal("50").compareTo(ok("GET", "/api/finance/summary", null).path("monthExpense").decimalValue()));
        assertEquals(0, new BigDecimal("650").compareTo(balance(account)));
        // reopening gives the money back
        ok("DELETE", "/api/finance/invoices/" + now.path("invoiceId").asText() + "/pay", null);
        assertEquals(0, new BigDecimal("700").compareTo(balance(account)));
    }

    @Test @Order(2)
    void monthsFollowTheClosingDayAndAnEntryCanCountInAnotherMonth() throws Exception {
        // history as if months had followed the closing day since January 2025
        jdbc.update("insert into finance_month_rules (user_id, effective_from, mode, start_day, card_id) values ((select id from users where email = 'cards@example.com'), '2025-01', 'CLOSING', 5, ?::uuid)", card);
        JsonNode march = ok("GET", "/api/finance/month?month=2025-03", null);
        assertEquals("2025-03-05", march.path("start").asText());
        assertEquals("2025-04-04", march.path("end").asText());
        assertEquals(1, entriesIn("2025-03")); // the purchase of 3 April
        assertEquals(0, entriesIn("2025-04"));

        JsonNode moved = buy(tx("2025-04-20", "40", ",\"monthOverride\":\"2025-02\""));
        assertEquals("2025-02", moved.path("monthOverride").asText());
        assertEquals(1, entriesIn("2025-02"));
        assertEquals(0, entriesIn("2025-04"));
        assertEquals(400, status("POST", "/api/finance/transactions", tx("2025-04-20", "40", ",\"monthOverride\":\"2025-13\"")));
        ok("DELETE", "/api/finance/transactions/" + moved.path("id").asText(), null);
    }

    @Test @Order(3)
    void installmentsFallInConsecutiveInvoicesAndMoveTogether() throws Exception {
        JsonNode first = buy(tx("2025-06-10", "100", ",\"installments\":3"));
        String group = first.path("installmentGroup").asText();
        var rows = jdbc.queryForList("select amount, invoice_id, installment_no from finance_transactions where installment_group = ?::uuid order by installment_no", group);
        assertEquals(3, rows.size());
        assertEquals(0, new BigDecimal("33.34").compareTo((BigDecimal) rows.get(0).get("amount")));
        assertEquals(0, new BigDecimal("33.33").compareTo((BigDecimal) rows.get(2).get("amount")));
        assertEquals(3, rows.stream().map((r) -> r.get("invoice_id")).distinct().count());
        assertEquals(400, status("POST", "/api/finance/transactions", "{\"kind\":\"EXPENSE\",\"amount\":100,\"date\":\"2025-06-10\",\"accountId\":\"" + account + "\",\"installments\":3}"));

        // editing the purchase re-makes every installment
        ok("PUT", "/api/finance/transactions/" + first.path("id").asText(), tx("2025-06-10", "90", ",\"installments\":3"));
        rows = jdbc.queryForList("select amount from finance_transactions where installment_group = ?::uuid", group);
        assertEquals(3, rows.size());
        rows.forEach((r) -> assertEquals(0, new BigDecimal("30").compareTo((BigDecimal) r.get("amount"))));
        String one = jdbc.queryForObject("select id::text from finance_transactions where installment_group = ?::uuid and installment_no = 2", String.class, group);
        ok("DELETE", "/api/finance/transactions/" + one + "?only=true", null);
        assertEquals(2, jdbc.queryForObject("select count(*) from finance_transactions where installment_group = ?::uuid", Integer.class, group));
        String rest = jdbc.queryForObject("select id::text from finance_transactions where installment_group = ?::uuid and installment_no = 1", String.class, group);
        ok("DELETE", "/api/finance/transactions/" + rest, null);
        assertEquals(0, jdbc.queryForObject("select count(*) from finance_transactions where installment_group = ?::uuid", Integer.class, group));
    }

    @Test @Order(4)
    void newClosingDayKeepsPastInvoicesAndMonthsAsTheyWere() throws Exception {
        var before = jdbc.queryForList("select id, period_start, period_end, due_on from finance_invoices where card_id = ?::uuid and period_end < ?::date order by period_start", card, today);
        assertFalse(before.isEmpty());
        ok("PUT", "/api/finance/cards/" + card, "{\"accountId\":\"" + account + "\",\"name\":\"Crédito\",\"kind\":\"CREDIT\",\"closingDay\":10,\"dueDay\":17}");
        var after = jdbc.queryForList("select id, period_start, period_end, due_on from finance_invoices where card_id = ?::uuid and period_end < ?::date order by period_start", card, today);
        assertEquals(before, after);
        // months followed this card: the 2025 months keep their cut, the new day starts next month
        assertEquals("2025-03-05", ok("GET", "/api/finance/month?month=2025-03", null).path("start").asText());
        JsonNode setting = ok("GET", "/api/finance/month-rule", null);
        assertEquals("CLOSING", setting.path("mode").asText());
        assertEquals(10, setting.path("day").asInt());
    }

    @Test @Order(5)
    void monthRuleNeedsACreditCardForCardModes() throws Exception {
        assertEquals(400, status("PUT", "/api/finance/month-rule", "{\"mode\":\"CLOSING\"}"));
        assertEquals(400, status("PUT", "/api/finance/month-rule", "{\"mode\":\"CUSTOM\",\"startDay\":0}"));
        JsonNode s = ok("PUT", "/api/finance/month-rule", "{\"mode\":\"CUSTOM\",\"startDay\":5}");
        assertEquals("CUSTOM", s.path("mode").asText());
        assertEquals(3, s.path("preview").size());
        assertEquals(5, java.time.LocalDate.parse(s.path("preview").get(1).path("start").asText()).getDayOfMonth());
    }

    @Test @Order(6)
    void prepaidHasItsOwnBalance() throws Exception {
        String pre = ok("POST", "/api/finance/cards", "{\"accountId\":\"" + account + "\",\"name\":\"Pré\",\"kind\":\"PREPAID\"}").path("id").asText();
        BigDecimal bank = balance(account);
        ok("POST", "/api/finance/cards/" + pre + "/topup", "{\"amount\":200}");
        assertEquals(0, bank.subtract(new BigDecimal("200")).compareTo(balance(account)));
        assertEquals(0, new BigDecimal("200").compareTo(cardNode(pre).path("balance").decimalValue()));
        ok("POST", "/api/finance/transactions", "{\"kind\":\"EXPENSE\",\"amount\":50,\"date\":\"" + today + "\",\"cardId\":\"" + pre + "\"}");
        assertEquals(0, new BigDecimal("150").compareTo(cardNode(pre).path("balance").decimalValue()));
        assertEquals(0, bank.subtract(new BigDecimal("200")).compareTo(balance(account)));
        assertEquals(400, status("POST", "/api/finance/cards/" + card + "/topup", "{\"amount\":10}"));
    }

    @Test @Order(7)
    void aCardWithEntriesIsArchivedAndOthersCantTouchIt() throws Exception {
        String inv = jdbc.queryForObject("select id::text from finance_invoices where card_id = ?::uuid limit 1", String.class, card);
        assertEquals(404, send("GET", "/api/finance/cards/" + card + "/invoice", null, other).statusCode());
        assertEquals(404, send("POST", "/api/finance/invoices/" + inv + "/pay", null, other).statusCode());
        assertEquals(404, send("PUT", "/api/finance/cards/" + card, "{\"accountId\":\"" + account + "\",\"name\":\"X\",\"kind\":\"DEBIT\"}", other).statusCode());
        assertEquals(409, status("PUT", "/api/finance/cards/" + card, "{\"accountId\":\"" + account + "\",\"name\":\"Crédito\",\"kind\":\"DEBIT\"}"));
        int entries = jdbc.queryForObject("select count(*) from finance_transactions where card_id = ?::uuid", Integer.class, card);
        ok("DELETE", "/api/finance/cards/" + card, null);
        assertTrue(cardNode(card).path("archived").asBoolean());
        assertEquals(entries, jdbc.queryForObject("select count(*) from finance_transactions where card_id = ?::uuid", Integer.class, card));
        // months that followed it keep working: back to the calendar from next month on, nothing before moves
        assertEquals("2025-03-05", ok("GET", "/api/finance/month?month=2025-03", null).path("start").asText());
    }

    @Test @Order(8)
    void anAccountCanNameItsBank() throws Exception {
        var a = ok("POST", "/api/finance/accounts", "{\"name\":\"Nubank\",\"kind\":\"CHECKING\",\"currency\":\"BRL\",\"institution\":\"nubank\"}");
        assertEquals("nubank", a.path("institution").asText());
        String id = a.path("id").asText();
        // "other": a free name and no institution
        var b = ok("PUT", "/api/finance/accounts/" + id, "{\"account\":{\"name\":\"Cofre\",\"kind\":\"CHECKING\",\"currency\":\"BRL\",\"institution\":null}}");
        assertTrue(b.path("institution").isNull());
        assertEquals(400, status("POST", "/api/finance/accounts", "{\"name\":\"X\",\"kind\":\"CHECKING\",\"currency\":\"BRL\",\"institution\":\"banco-falso\"}"));
    }

    @Test @Order(8)
    void aCardKeepsItsBankNetworkAndLastDigits() throws Exception {
        var c = ok("POST", "/api/finance/cards", "{\"accountId\":\"" + account + "\",\"name\":\"Black\",\"kind\":\"DEBIT\",\"institution\":\"c6\",\"network\":\"MASTERCARD\",\"last4\":\"4821\"}");
        assertEquals("c6", c.path("institution").asText());
        assertEquals("MASTERCARD", c.path("network").asText());
        assertEquals("4821", c.path("last4").asText());
        String id = c.path("id").asText();
        var d = ok("PUT", "/api/finance/cards/" + id, "{\"accountId\":\"" + account + "\",\"name\":\"Black\",\"kind\":\"DEBIT\",\"network\":\"ELO\",\"last4\":\"\"}");
        assertTrue(d.path("institution").isNull());
        assertEquals("ELO", d.path("network").asText());
        assertTrue(d.path("last4").isNull());
        assertEquals(400, status("POST", "/api/finance/cards", "{\"accountId\":\"" + account + "\",\"name\":\"X\",\"kind\":\"DEBIT\",\"network\":\"DISCOVER\"}"));
        assertEquals(400, status("POST", "/api/finance/cards", "{\"accountId\":\"" + account + "\",\"name\":\"X\",\"kind\":\"DEBIT\",\"last4\":\"12a4\"}"));
        assertEquals(400, status("POST", "/api/finance/cards", "{\"accountId\":\"" + account + "\",\"name\":\"X\",\"kind\":\"DEBIT\",\"institution\":\"Banco Falso\"}"));
    }

    @Test @Order(9)
    void aSalaryAccountIsAKindOfAccount() throws Exception {
        var a = ok("POST", "/api/finance/accounts", "{\"name\":\"Salário\",\"kind\":\"SALARY\",\"currency\":\"BRL\",\"institution\":\"itau\"}");
        assertEquals("SALARY", a.path("kind").asText());
        assertEquals(400, status("POST", "/api/finance/accounts", "{\"name\":\"X\",\"kind\":\"PAYCHECK\",\"currency\":\"BRL\"}"));
    }

    @Test @Order(20)
    void anInvoicePaidAfterClosingButBeforeItsDueDateStaysPaidAndLaterPurchasesGoToTheNextMonth() throws Exception {
        String mine = access;
        access = register("late-pay@example.com");
        try {
            var day = java.time.LocalDate.parse(ok("GET", "/api/finance/summary", null).path("today").asText());
            // closing a few days ago, due a few days ahead (days 1..28 so every month has them)
            int back = 2; while (day.minusDays(back).getDayOfMonth() > 28) back++;
            int ahead = 4; while (day.plusDays(ahead).getDayOfMonth() > 28) ahead++;
            int closing = day.minusDays(back).getDayOfMonth(), due = day.plusDays(ahead).getDayOfMonth();
            String acc = ok("POST", "/api/finance/accounts", "{\"name\":\"Banco\",\"kind\":\"CHECKING\",\"currency\":\"BRL\",\"initialBalance\":1000}").path("id").asText();
            String cc = ok("POST", "/api/finance/cards", "{\"accountId\":\"" + acc + "\",\"name\":\"C\",\"kind\":\"CREDIT\",\"closingDay\":" + closing + ",\"dueDay\":" + due + "}").path("id").asText();
            // months follow this card's closing day
            jdbc.update("insert into finance_month_rules (user_id, effective_from, mode, start_day, card_id) values ((select id from users where email = 'late-pay@example.com'), ?, 'CLOSING', ?, ?::uuid)",
                java.time.YearMonth.from(day.minusMonths(3)).toString(), closing, cc);
            String before = day.minusDays(back + 1).toString();
            JsonNode old = ok("POST", "/api/finance/transactions", "{\"kind\":\"EXPENSE\",\"amount\":200,\"date\":\"" + before + "\",\"note\":\"antes\",\"cardId\":\"" + cc + "\"}").path("tx");
            String invId = old.path("invoiceId").asText();
            JsonNode inv = ok("GET", "/api/finance/cards/" + cc + "/invoice?invoice=" + invId, null).path("invoice");
            assertTrue(inv.path("closed").asBoolean(), inv.toString());
            assertTrue(java.time.LocalDate.parse(inv.path("dueOn").asText()).isAfter(day), inv.toString());

            // paid today: after closing, before the due date
            JsonNode paid = ok("POST", "/api/finance/invoices/" + invId + "/pay", null);
            assertEquals(day.toString(), paid.path("paidOn").asText());
            assertEquals(0, new BigDecimal("800").compareTo(balance(acc)));
            // a purchase today goes into the next invoice, which is the card's current one
            JsonNode now = ok("POST", "/api/finance/transactions", "{\"kind\":\"EXPENSE\",\"amount\":30,\"date\":\"" + day + "\",\"note\":\"depois\",\"cardId\":\"" + cc + "\"}").path("tx");
            assertNotEquals(invId, now.path("invoiceId").asText());
            JsonNode cardNow = cardNode(cc);
            assertEquals(now.path("invoiceId").asText(), cardNow.path("current").path("id").asText());
            assertEquals(0, new BigDecimal("30").compareTo(cardNow.path("used").decimalValue()), "only the open invoice is still owed");
            // the paid one stays paid, also when read again
            assertEquals(day.toString(), ok("GET", "/api/finance/cards/" + cc + "/invoice?invoice=" + invId, null).path("invoice").path("paidOn").asText());

            // months: the old purchase in the month that ended at the closing, today's in the month that started there
            JsonNode summary = ok("GET", "/api/finance/summary", null);
            String thisMonth = summary.path("period").path("label").asText();
            assertEquals(day.minusDays(back).toString(), summary.path("period").path("start").asText());
            String list = ok("GET", "/api/finance/transactions?month=" + thisMonth, null).toString();
            assertTrue(list.contains("depois") && !list.contains("antes"), list);
            assertEquals(0, new BigDecimal("30").compareTo(summary.path("monthExpense").decimalValue()));
            String prev = java.time.YearMonth.parse(thisMonth).minusMonths(1).toString();
            assertTrue(ok("GET", "/api/finance/transactions?month=" + prev, null).toString().contains("antes"));
            // the month's ceiling counts the same month: today's credit purchase, not the one before the closing
            ok("PUT", "/api/finance/budget", "{\"amount\":100,\"currency\":\"BRL\"}");
            JsonNode b = ok("GET", "/api/finance/summary", null).path("budget");
            assertEquals(0, new BigDecimal("100").compareTo(b.path("limit").decimalValue()));
            assertEquals(0, new BigDecimal("30").compareTo(b.path("spent").decimalValue()), b.toString());
            assertEquals(400, status("PUT", "/api/finance/budget", "{\"amount\":-5,\"currency\":\"BRL\"}"));
            assertEquals(400, status("PUT", "/api/finance/budget", "{\"amount\":5,\"currency\":\"XYZ\"}"));
            ok("PUT", "/api/finance/budget", "{\"amount\":null}");
            assertTrue(ok("GET", "/api/finance/summary", null).path("budget").isNull());
        } finally { access = mine; }
    }

    @Test @Order(21)
    void aSubscriptionOnTheCreditCardGoesIntoTheInvoiceAndRepeatsMonthly() throws Exception {
        card = ok("POST", "/api/finance/cards", "{\"accountId\":\"" + account + "\",\"name\":\"Assinaturas\",\"kind\":\"CREDIT\",\"closingDay\":5,\"dueDay\":12}").path("id").asText();
        // repeating from today's purchase: the purchase is the first charge, the next is a month later
        JsonNode t = ok("POST", "/api/finance/transactions", "{\"kind\":\"EXPENSE\",\"amount\":39.9,\"date\":\"" + today + "\",\"note\":\"Streaming\",\"cardId\":\"" + card + "\",\"repeat\":true,\"subscription\":true}").path("tx");
        assertTrue(t.path("onCredit").asBoolean());
        String recId = t.path("recurrenceId").asText();
        JsonNode rec = null;
        for (JsonNode r : ok("GET", "/api/finance/recurrences", null)) if (r.path("id").asText().equals(recId)) rec = r;
        assertNotNull(rec);
        assertTrue(rec.path("subscription").asBoolean());
        assertEquals(card, rec.path("cardId").asText());
        assertEquals("MONTHLY", rec.path("frequency").asText());
        var day = java.time.LocalDate.parse(today);
        assertEquals(FinanceRules.nextOccurrence("MONTHLY", day, day.getDayOfMonth()).toString(), rec.path("nextOn").asText());

        // a subscription started in the past catches up on the card, each charge in the invoice of its day
        String start = day.minusMonths(2).toString();
        JsonNode yearly = ok("POST", "/api/finance/recurrences", "{\"kind\":\"EXPENSE\",\"amount\":120,\"note\":\"Antivírus\",\"frequency\":\"YEARLY\",\"startOn\":\"" + start + "\",\"cardId\":\"" + card + "\",\"subscription\":true}");
        assertEquals(java.time.LocalDate.parse(start).plusYears(1).toString(), yearly.path("nextOn").asText());
        long charged = jdbc.queryForObject("select count(*) from finance_transactions where recurrence_id = ?::uuid and on_credit and card_id = ?::uuid and invoice_id is not null", Long.class, yearly.path("id").asText(), card);
        assertEquals(1, charged);
        assertEquals(400, status("POST", "/api/finance/recurrences", "{\"kind\":\"EXPENSE\",\"amount\":10,\"note\":\" \",\"frequency\":\"MONTHLY\",\"startOn\":\"" + today + "\",\"cardId\":\"" + card + "\",\"subscription\":true}"));
        assertEquals(400, status("POST", "/api/finance/recurrences", "{\"kind\":\"EXPENSE\",\"amount\":10,\"note\":\"x\",\"frequency\":\"DAILY\",\"startOn\":\"" + today + "\",\"accountId\":\"" + account + "\"}"));
        // repeating an installment purchase makes no sense
        assertEquals(400, status("POST", "/api/finance/transactions", tx(today, "300", ",\"installments\":3,\"repeat\":true")));

        // a new price from the next charge on
        String next = rec.path("nextOn").asText();
        JsonNode edited = ok("PUT", "/api/finance/recurrences/" + recId, "{\"kind\":\"EXPENSE\",\"amount\":44.9,\"note\":\"Streaming\",\"frequency\":\"MONTHLY\",\"startOn\":\"" + next + "\",\"cardId\":\"" + card + "\",\"subscription\":true}");
        assertEquals(0, new BigDecimal("44.9").compareTo(edited.path("amount").decimalValue()));
        assertEquals(0, new BigDecimal("39.9").compareTo(t.path("amount").decimalValue()));
        // pausing stops the charges; resuming starts from the next date, without the missed ones
        JsonNode paused = ok("POST", "/api/finance/recurrences/" + recId + "/active", "{\"on\":false}");
        assertFalse(paused.path("active").asBoolean());
        jdbc.update("update finance_recurrences set next_on = ? where id = ?::uuid", java.sql.Date.valueOf(day.minusMonths(3)), recId);
        JsonNode back = ok("POST", "/api/finance/recurrences/" + recId + "/active", "{\"on\":true}");
        assertTrue(back.path("active").asBoolean());
        assertFalse(java.time.LocalDate.parse(back.path("nextOn").asText()).isBefore(day));
        assertEquals(404, send("POST", "/api/finance/recurrences/" + recId + "/active", "{\"on\":false}", other).statusCode());
    }

    @Test @Order(22)
    void aRideAppMarksATransportExpense() throws Exception {
        JsonNode t = ok("POST", "/api/finance/transactions", "{\"kind\":\"EXPENSE\",\"amount\":18,\"date\":\"" + today + "\",\"accountId\":\"" + account + "\",\"ride\":\"UBER\"}").path("tx");
        assertEquals("UBER", t.path("ride").asText());
        JsonNode e = ok("PUT", "/api/finance/transactions/" + t.path("id").asText(), "{\"kind\":\"EXPENSE\",\"amount\":18,\"date\":\"" + today + "\",\"accountId\":\"" + account + "\",\"ride\":\"NINETY9\"}");
        assertEquals("NINETY9", e.path("ride").asText());
        assertEquals("INDRIVE", ok("PUT", "/api/finance/transactions/" + t.path("id").asText(), "{\"kind\":\"EXPENSE\",\"amount\":18,\"date\":\"" + today + "\",\"accountId\":\"" + account + "\",\"ride\":\"INDRIVE\"}").path("ride").asText());
        assertEquals(400, status("POST", "/api/finance/transactions", "{\"kind\":\"EXPENSE\",\"amount\":18,\"date\":\"" + today + "\",\"accountId\":\"" + account + "\",\"ride\":\"TAXI\"}"));
        assertEquals(400, status("POST", "/api/finance/transactions", "{\"kind\":\"INCOME\",\"amount\":18,\"date\":\"" + today + "\",\"accountId\":\"" + account + "\",\"ride\":\"UBER\"}"));
        ok("DELETE", "/api/finance/transactions/" + t.path("id").asText(), null);
    }

    @Test @Order(23)
    void payDaysAreMarkedByHandOrByAnIncomeAndUnmarkWhenItIsDeleted() throws Exception {
        var day = java.time.LocalDate.parse(today);
        int payDay = Math.min(28, day.minusDays(3).getDayOfMonth());
        JsonNode p = ok("POST", "/api/finance/pay-plans", "{\"name\":\"Salário\",\"amount\":5000,\"accountId\":\"" + account + "\",\"cadence\":\"MONTHLY\",\"days\":[" + payDay + "],\"startOn\":\"" + day.minusMonths(3) + "\"}");
        String plan = p.path("id").asText();
        assertEquals("BRL", p.path("currency").asText());
        // the most recent pay day that has passed is late until it's marked
        JsonNode last = null;
        for (JsonNode d : p.path("payDays")) if (!java.time.LocalDate.parse(d.path("dueOn").asText()).isAfter(day)) last = d;
        assertNotNull(last);
        String due = last.path("dueOn").asText();
        assertEquals(java.time.LocalDate.parse(due).isBefore(day), last.path("late").asBoolean());

        // an income entry tied to that day marks it; deleting the entry un-marks it
        JsonNode t = ok("POST", "/api/finance/transactions", "{\"kind\":\"INCOME\",\"amount\":5000,\"date\":\"" + today + "\",\"accountId\":\"" + account + "\",\"payPlanId\":\"" + plan + "\",\"payDueOn\":\"" + due + "\"}").path("tx");
        JsonNode marked = dayOf(plan, due);
        assertTrue(marked.path("received").asBoolean());
        assertEquals(t.path("id").asText(), marked.path("txId").asText());
        assertFalse(marked.path("late").asBoolean());
        ok("DELETE", "/api/finance/transactions/" + t.path("id").asText(), null);
        assertFalse(dayOf(plan, due).path("received").asBoolean());

        // by hand, and undone
        ok("POST", "/api/finance/pay-plans/" + plan + "/receive", "{\"dueOn\":\"" + due + "\"}");
        assertTrue(dayOf(plan, due).path("received").asBoolean());
        ok("DELETE", "/api/finance/pay-plans/" + plan + "/receive?dueOn=" + due, null);
        assertFalse(dayOf(plan, due).path("received").asBoolean());

        // twice a month needs two days; a day off the plan is refused; others can't see it
        assertEquals(400, status("POST", "/api/finance/pay-plans", "{\"name\":\"Q\",\"cadence\":\"SEMIMONTHLY\",\"days\":[5]}"));
        assertEquals(400, status("POST", "/api/finance/pay-plans/" + plan + "/receive", "{\"dueOn\":\"" + java.time.LocalDate.parse(due).plusDays(1) + "\"}"));
        assertEquals(404, send("POST", "/api/finance/pay-plans/" + plan + "/receive", "{\"dueOn\":\"" + due + "\"}", other).statusCode());
        ok("DELETE", "/api/finance/pay-plans/" + plan, null);
    }

    JsonNode dayOf(String plan, String due) throws Exception {
        for (JsonNode p : ok("GET", "/api/finance/pay-plans", null))
            if (p.path("id").asText().equals(plan)) for (JsonNode d : p.path("payDays")) if (d.path("dueOn").asText().equals(due)) return d;
        throw new AssertionError("no day " + due);
    }

    @Test @Order(24)
    void aSubscriptionCanNameAKnownService() throws Exception {
        JsonNode r = ok("POST", "/api/finance/recurrences", "{\"accountId\":\"" + account + "\",\"kind\":\"EXPENSE\",\"amount\":55.9,\"note\":\"Netflix\",\"frequency\":\"MONTHLY\",\"startOn\":\"" + java.time.LocalDate.parse(today).plusDays(3) + "\",\"subscription\":true,\"service\":\"netflix\"}");
        assertEquals("netflix", r.path("service").asText());
        JsonNode u = ok("PUT", "/api/finance/recurrences/" + r.path("id").asText(), "{\"accountId\":\"" + account + "\",\"kind\":\"EXPENSE\",\"amount\":55.9,\"note\":\"Meu app\",\"frequency\":\"MONTHLY\",\"startOn\":\"" + java.time.LocalDate.parse(today).plusDays(3) + "\",\"subscription\":true,\"service\":\"\"}");
        assertTrue(u.path("service").isNull());
        assertEquals(400, status("POST", "/api/finance/recurrences", "{\"accountId\":\"" + account + "\",\"kind\":\"EXPENSE\",\"amount\":5,\"note\":\"X\",\"frequency\":\"MONTHLY\",\"startOn\":\"" + today + "\",\"service\":\"../x\"}"));
        ok("DELETE", "/api/finance/recurrences/" + r.path("id").asText(), null);
    }

    @Test @Order(25)
    void aSubscriptionCanCarryItsOwnLogo() throws Exception {
        JsonNode r = ok("POST", "/api/finance/recurrences", "{\"accountId\":\"" + account + "\",\"kind\":\"EXPENSE\",\"amount\":9.9,\"note\":\"Meu app\",\"frequency\":\"MONTHLY\",\"startOn\":\"" + java.time.LocalDate.parse(today).plusDays(3) + "\",\"subscription\":true}");
        String id = r.path("id").asText();
        assertEquals(0, r.path("logoVersion").asLong());
        byte[] png = java.util.Base64.getDecoder().decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==");
        var up = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/finance/recurrences/" + id + "/logo"))
            .PUT(BodyPublishers.ofByteArray(png)).header("Content-Type", "image/png").header("Authorization", "Bearer " + access).build(), BodyHandlers.ofString());
        assertEquals(200, up.statusCode(), up.body());
        assertEquals(1, JSON.readTree(up.body()).path("logoVersion").asLong());
        var got = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/finance/recurrences/" + id + "/logo?v=1"))
            .header("Authorization", "Bearer " + access).build(), BodyHandlers.ofByteArray());
        assertEquals(200, got.statusCode());
        assertArrayEquals(png, got.body());
        // someone else can't read it
        assertEquals(404, send("GET", "/api/finance/recurrences/" + id + "/logo", null, other).statusCode());
        ok("DELETE", "/api/finance/recurrences/" + id + "/logo", null);
        assertEquals(404, status("GET", "/api/finance/recurrences/" + id + "/logo", null));
        ok("DELETE", "/api/finance/recurrences/" + id, null);
    }
}
