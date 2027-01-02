package app.zimbro.finance;

import static org.junit.jupiter.api.Assertions.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@Testcontainers
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class FinanceIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access;
    static String acc, cat, goal, other;

    HttpResponse<String> send(String method, String path, String body, String... headers) throws Exception {
        var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .method(method, body == null ? BodyPublishers.noBody() : BodyPublishers.ofString(body));
        for (int i = 0; i < headers.length; i += 2) b.header(headers[i], headers[i + 1]);
        return http.send(b.build(), BodyHandlers.ofString());
    }
    HttpResponse<String> api(String method, String path, String body) throws Exception {
        return send(method, path, body, "Authorization", "Bearer " + access, "Content-Type", "application/json");
    }
    static String first(String s, String regex) {
        Matcher m = Pattern.compile(regex).matcher(s);
        assertTrue(m.find(), "no match for " + regex + " in " + s);
        return m.group(1);
    }

    String id(HttpResponse<String> r) { return first(r.body(), "\"id\"\\s*:\\s*\"([^\"]*)\""); }
    long tokens() { return jdbc.queryForObject("select tokens from gamification_profile where user_id = (select id from users where email = 'fin@example.com')", Long.class); }
    String today() throws Exception { return first(api("GET", "/api/day", null).body(), "\"today\"\\s*:\\s*\"([^\"]*)\""); }

    @Test @Order(1)
    void setUp() throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"fin@example.com\",\"password\":\"senha-forte-1\",\"displayName\":\"Fin\",\"language\":\"pt-BR\"}", "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        access = first(r.body(), "\"accessToken\"\\s*:\\s*\"([^\"]*)\"");
    }

    @Test @Order(2)
    void accountsCategoriesAndValidation() throws Exception {
        assertEquals(400, api("POST", "/api/finance/accounts", "{\"name\":\"X\",\"kind\":\"CHECKING\",\"currency\":\"XXX\"}").statusCode());
        assertEquals(400, api("POST", "/api/finance/accounts", "{\"name\":\" \",\"kind\":\"CHECKING\",\"currency\":\"BRL\"}").statusCode());
        var a = api("POST", "/api/finance/accounts", "{\"name\":\"Conta\",\"kind\":\"CHECKING\",\"currency\":\"BRL\",\"initialBalance\":1000}");
        assertEquals(201, a.statusCode(), a.body());
        acc = id(a);
        var c = api("GET", "/api/finance/categories", null);
        assertTrue(c.body().contains("Alimentação"), "default categories are seeded in the user's language");
        var created = api("POST", "/api/finance/categories", "{\"name\":\"Mercado\",\"kind\":\"EXPENSE\",\"icon\":\"fork-knife\",\"color\":\"#E8A33D\",\"monthlyLimit\":300,\"limitCurrency\":\"BRL\"}");
        assertEquals(201, created.statusCode(), created.body());
        cat = id(created);
        assertEquals(400, api("POST", "/api/finance/categories", "{\"name\":\"Z\",\"kind\":\"EXPENSE\",\"monthlyLimit\":-1,\"limitCurrency\":\"BRL\"}").statusCode());
    }

    @Test @Order(3)
    void loggingRewardsOncePerDayAndBalanceFollows() throws Exception {
        long before = tokens();
        var t1 = api("POST", "/api/finance/transactions", "{\"accountId\":\"" + acc + "\",\"categoryId\":\"" + cat + "\",\"kind\":\"EXPENSE\",\"amount\":120.50,\"date\":\"" + today() + "\",\"note\":\"feira\"}");
        assertEquals(201, t1.statusCode(), t1.body());
        long afterFirst = tokens();
        assertTrue(afterFirst > before, "first entry of the day rewards");
        api("POST", "/api/finance/transactions", "{\"accountId\":\"" + acc + "\",\"kind\":\"INCOME\",\"amount\":50,\"date\":\"" + today() + "\"}");
        assertEquals(afterFirst, tokens(), "a second entry the same day gives nothing, so it cannot be farmed");
        var accounts = api("GET", "/api/finance/accounts", null).body();
        assertTrue(accounts.contains("929.5"), accounts); // 1000 - 120.50 + 50
        // a category of the other kind is refused
        assertEquals(400, api("POST", "/api/finance/transactions", "{\"accountId\":\"" + acc + "\",\"categoryId\":\"" + cat + "\",\"kind\":\"INCOME\",\"amount\":5,\"date\":\"" + today() + "\"}").statusCode());
        assertEquals(400, api("POST", "/api/finance/transactions", "{\"accountId\":\"" + acc + "\",\"kind\":\"EXPENSE\",\"amount\":0,\"date\":\"" + today() + "\"}").statusCode());
    }

    @Test @Order(4)
    void summaryShowsBudgetAndTotals() throws Exception {
        var s = api("GET", "/api/finance/summary", null);
        assertEquals(200, s.statusCode(), s.body());
        assertTrue(s.body().contains("\"streak\":1"), s.body());
        assertTrue(s.body().contains("\"spent\":120.50"), s.body());
        assertTrue(s.body().contains("\"monthExpense\":120.50"), s.body());
        assertTrue(s.body().contains("\"spending\":[{\"categoryId\":\"" + cat + "\",\"name\":\"Mercado\",\"icon\":\"fork-knife\",\"color\":\"#e8a33d\",\"amount\":120.50}]"), s.body());
        // income gets its own slices (the 50 had no category)
        assertTrue(s.body().contains("\"earning\":[{\"categoryId\":null,\"name\":\"\",\"icon\":\"tag\",\"color\":\"#8a8380\",\"amount\":50.00}]"), s.body());
        // a slice's entries: by category and kind, or the ones without a category
        String byCat = api("GET", "/api/finance/transactions?category=" + cat + "&kind=EXPENSE", null).body();
        assertTrue(byCat.contains("feira") && !byCat.contains("\"INCOME\""), byCat);
        String loose = api("GET", "/api/finance/transactions?category=none&kind=INCOME", null).body();
        assertTrue(loose.contains("\"amount\":50") && !loose.contains("feira"), loose);
        assertEquals(400, api("GET", "/api/finance/transactions?category=xyz", null).statusCode());
        assertEquals(400, api("GET", "/api/finance/transactions?kind=TRANSFER", null).statusCode());
    }

    @Test @Order(5)
    void goalsRewardContributionAndCompletionOnce() throws Exception {
        var g = api("POST", "/api/finance/goals", "{\"name\":\"Viagem\",\"currency\":\"BRL\",\"target\":100}");
        assertEquals(201, g.statusCode(), g.body());
        goal = id(g);
        long before = tokens();
        var c1 = api("POST", "/api/finance/goals/" + goal + "/contribute", "{\"amount\":60}");
        assertTrue(c1.body().contains("\"completed\":false"), c1.body());
        var c2 = api("POST", "/api/finance/goals/" + goal + "/contribute", "{\"amount\":60}");
        assertTrue(c2.body().contains("\"completed\":true"), c2.body());
        long gained = tokens() - before;
        assertTrue(gained >= 20, "completing a goal pays a lot, got " + gained);
        var c3 = api("POST", "/api/finance/goals/" + goal + "/contribute", "{\"amount\":10}");
        assertTrue(c3.body().contains("\"completed\":false"), "completion is paid only once");
        assertEquals(400, api("POST", "/api/finance/goals/" + goal + "/contribute", "{\"amount\":-5}").statusCode());
    }

    @Test @Order(6)
    void recurrenceCatchesUpWithoutRewardAndMonthlyClamps() throws Exception {
        long before = tokens();
        var r = api("POST", "/api/finance/recurrences", "{\"accountId\":\"" + acc + "\",\"kind\":\"EXPENSE\",\"amount\":10,\"note\":\"assinatura\",\"frequency\":\"WEEKLY\",\"startOn\":\"" + java.time.LocalDate.parse(today()).minusDays(14) + "\"}");
        assertEquals(201, r.statusCode(), r.body());
        int n = jdbc.queryForObject("select count(*) from finance_transactions where recurrence_id is not null", Integer.class);
        assertEquals(3, n, "start, +7 and +14 days are all due today");
        assertEquals(before, tokens(), "automatic entries are not rewarded");
        api("GET", "/api/finance/summary", null);
        assertEquals(3, (int) jdbc.queryForObject("select count(*) from finance_transactions where recurrence_id is not null", Integer.class), "no duplicates on later calls");
    }

    @Test @Order(7)
    void importPreviewFlagsDuplicatesAndConfirmIsIdempotent() throws Exception {
        String csv = "date,description,amount\\n" + today() + ",Padaria,-8.50\\n" + today() + ",Pix,20\\n";
        var p = api("POST", "/api/finance/import/preview", "{\"accountId\":\"" + acc + "\",\"text\":\"" + csv + "\"}");
        assertEquals(200, p.statusCode(), p.body());
        assertTrue(p.body().contains("\"duplicate\":false"));
        var hash = first(p.body(), "\"hash\"\\s*:\\s*\"([0-9a-f]{64})\"");
        String items = "[{\"date\":\"" + today() + "\",\"description\":\"Padaria\",\"amount\":8.50,\"kind\":\"EXPENSE\",\"hash\":\"" + hash + "\"}]";
        long before = tokens();
        var ok = api("POST", "/api/finance/import/confirm", "{\"accountId\":\"" + acc + "\",\"items\":" + items + "}");
        assertTrue(ok.body().contains("\"imported\":1"), ok.body());
        assertTrue(api("POST", "/api/finance/import/confirm", "{\"accountId\":\"" + acc + "\",\"items\":" + items + "}").body().contains("\"imported\":0"));
        assertTrue(api("POST", "/api/finance/import/preview", "{\"accountId\":\"" + acc + "\",\"text\":\"" + csv + "\"}").body().contains("\"duplicate\":true"));
        assertEquals(before, tokens(), "imports are not rewarded");
        assertEquals(400, api("POST", "/api/finance/import/preview", "{\"accountId\":\"" + acc + "\",\"text\":\"foo\\nbar\"}").statusCode());
    }

    @Test @Order(8)
    void previousMonthBudgetIsRewardedOnlyWhenKept() throws Exception {
        // an entry last month, under the limit
        String lastMonth = java.time.LocalDate.parse(today()).minusMonths(1).withDayOfMonth(10).toString();
        jdbc.update("insert into finance_transactions (user_id, account_id, category_id, kind, amount, occurred_on) select user_id, id, ?::uuid, 'EXPENSE', 50, ?::date from finance_accounts", cat, lastMonth);
        // earlier tests may already have settled last month (e.g. a weekly recurrence from 14 days ago lands there early in a month): start clean
        jdbc.update("delete from finance_budget_reward");
        long before = tokens();
        api("GET", "/api/finance/summary", null);
        long after = tokens();
        assertTrue(after > before, "kept budget pays");
        api("GET", "/api/finance/summary", null);
        assertEquals(after, tokens(), "only once per category and month");
    }

    @Test @Order(9)
    void otherUsersCannotTouchMyData() throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"other@example.com\",\"password\":\"senha-forte-1\",\"displayName\":\"Other\",\"language\":\"en\"}", "Content-Type", "application/json");
        String mine = access;
        access = first(r.body(), "\"accessToken\"\\s*:\\s*\"([^\"]*)\"");
        assertEquals(404, api("DELETE", "/api/finance/accounts/" + acc, null).statusCode());
        assertEquals(404, api("POST", "/api/finance/goals/" + goal + "/contribute", "{\"amount\":1}").statusCode());
        assertEquals(404, api("POST", "/api/finance/transactions", "{\"accountId\":\"" + acc + "\",\"kind\":\"EXPENSE\",\"amount\":1,\"date\":\"" + today() + "\"}").statusCode());
        assertFalse(api("GET", "/api/finance/accounts", null).body().contains(acc));
        other = access;
        access = mine;
    }

    HttpResponse<byte[]> bytes(String method, String path, byte[] body, String type, String token) throws Exception {
        var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).header("Authorization", "Bearer " + token)
                .method(method, body == null ? BodyPublishers.noBody() : BodyPublishers.ofByteArray(body));
        if (type != null) b.header("Content-Type", type);
        return http.send(b.build(), BodyHandlers.ofByteArray());
    }

    @Test @Order(10)
    void goalPictureUploadServeFocusAndRemove() throws Exception {
        byte[] webp = new byte[64];
        System.arraycopy("RIFF\0\0\0\0WEBPVP8 ".getBytes(java.nio.charset.StandardCharsets.ISO_8859_1), 0, webp, 0, 16);
        String path = "/api/finance/goals/" + goal + "/image";

        assertEquals(400, bytes("PUT", path, "not a picture at all".getBytes(), "image/png", access).statusCode(), "checked by its bytes, not its label");
        assertEquals(400, bytes("PUT", path, new byte[500 * 1024], "image/jpeg", access).statusCode());
        assertEquals(404, bytes("PUT", path, webp, "image/webp", other).statusCode(), "someone else's goal");

        var up = bytes("PUT", path, webp, "image/webp", access);
        assertEquals(200, up.statusCode(), new String(up.body()));
        var g = api("GET", "/api/finance/goals", null).body();
        assertTrue(g.contains("\"image\":\"custom\""), g);

        var got = bytes("GET", path, null, null, access);
        assertEquals(200, got.statusCode());
        assertEquals("image/webp", got.headers().firstValue("Content-Type").orElse(""));
        assertArrayEquals(webp, got.body());
        assertEquals(404, bytes("GET", path, null, null, other).statusCode());

        // editing the goal without image keeps the picture; focus moves; unknown ready-made keys are refused
        var keep = api("PUT", "/api/finance/goals/" + goal, "{\"name\":\"Viagem\",\"target\":100,\"imageFocus\":20}");
        assertTrue(keep.body().contains("\"image\":\"custom\"") && keep.body().contains("\"imageFocus\":20"), keep.body());
        assertEquals(400, api("PUT", "/api/finance/goals/" + goal, "{\"name\":\"Viagem\",\"target\":100,\"imageFocus\":101}").statusCode());
        assertEquals(400, api("PUT", "/api/finance/goals/" + goal, "{\"name\":\"Viagem\",\"target\":100,\"image\":\"banana\"}").statusCode());

        var off = api("PUT", "/api/finance/goals/" + goal, "{\"name\":\"Viagem\",\"target\":100,\"image\":\"\"}");
        assertTrue(off.body().contains("\"image\":null"), off.body());
        assertEquals(404, bytes("GET", path, null, null, access).statusCode(), "the bytes are gone too");
        assertEquals(400, api("PUT", "/api/finance/goals/" + goal, "{\"name\":\"Viagem\",\"target\":100,\"image\":\"custom\"}").statusCode(), "custom needs an upload");
    }

    @Test @Order(11)
    void budgetRewardFollowsAChosenStartDay() throws Exception {
        // a user whose month starts on the 20th: last month's budget is judged on 20th-to-19th, not on the calendar month
        var r = send("POST", "/api/auth/register", "{\"email\":\"custom@example.com\",\"password\":\"senha-forte-1\",\"displayName\":\"Custom\",\"language\":\"pt-BR\"}", "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        String mine = access;
        access = first(r.body(), "\"accessToken\"\\s*:\\s*\"([^\"]*)\"");
        try {
            String user = "(select id from users where email = 'custom@example.com')";
            jdbc.update("insert into finance_month_rules (user_id, effective_from, mode, start_day) values (" + user + ", '2020-01', 'CUSTOM', 20)");
            String account = id(api("POST", "/api/finance/accounts", "{\"name\":\"Conta\",\"kind\":\"CHECKING\",\"currency\":\"BRL\"}"));
            String kept = id(api("POST", "/api/finance/categories", "{\"name\":\"Dentro\",\"kind\":\"EXPENSE\",\"monthlyLimit\":100,\"limitCurrency\":\"BRL\"}"));
            String blown = id(api("POST", "/api/finance/categories", "{\"name\":\"Estourou\",\"kind\":\"EXPENSE\",\"monthlyLimit\":100,\"limitCurrency\":\"BRL\"}"));

            String now = first(api("GET", "/api/finance/summary", null).body(), "\"period\"\\s*:\\s*\\{\"label\"\\s*:\\s*\"([^\"]*)\"");
            String prevLabel = java.time.YearMonth.parse(now).minusMonths(1).toString();
            String prev = api("GET", "/api/finance/month?month=" + prevLabel, null).body();
            var start = java.time.LocalDate.parse(first(prev, "\"start\"\\s*:\\s*\"([^\"]*)\""));
            var end = java.time.LocalDate.parse(first(prev, "\"end\"\\s*:\\s*\"([^\"]*)\""));
            assertEquals(20, start.getDayOfMonth(), prev);
            assertEquals(19, end.getDayOfMonth(), prev);

            String ins = "insert into finance_transactions (user_id, account_id, category_id, kind, amount, occurred_on) values (" + user + ", ?::uuid, ?::uuid, 'EXPENSE', ?, ?::date)";
            jdbc.update(ins, account, kept, 50, start.toString());                 // under the limit, first day of that month
            jdbc.update(ins, account, kept, 500, start.minusDays(1).toString());  // the day before belongs to the month before: doesn't count
            jdbc.update(ins, account, blown, 150, end.toString());                // over the limit on its last day, which is already the next calendar month

            String rewarded = "select category_id::text from finance_budget_reward where user_id = " + user + " and month = ?";
            api("GET", "/api/finance/summary", null);
            assertEquals(java.util.List.of(kept), jdbc.queryForList(rewarded, String.class, prevLabel), "only the category kept within 20th-to-19th pays");
            api("GET", "/api/finance/summary", null);
            assertEquals(1, jdbc.queryForList(rewarded, String.class, prevLabel).size(), "once per category and month");
            assertNotEquals(blown, kept);
        } finally { access = mine; }
    }
}
