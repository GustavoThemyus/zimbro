package app.zimbro.stats;

import static org.junit.jupiter.api.Assertions.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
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

@Testcontainers
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class StatsIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access;
    static UUID userId;

    HttpResponse<String> api(String method, String path, String body) throws Exception {
        var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .method(method, body == null ? BodyPublishers.noBody() : BodyPublishers.ofString(body))
                .header("Authorization", "Bearer " + access).header("Content-Type", "application/json");
        return http.send(b.build(), BodyHandlers.ofString());
    }
    long tokens() { return jdbc.queryForObject("select tokens from gamification_profile where user_id = ?", Long.class, userId); }

    @Test @Order(1)
    void register() throws Exception {
        var r = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/auth/register"))
                .POST(BodyPublishers.ofString("{\"email\":\"stats@example.com\",\"password\":\"senha-forte-1\",\"displayName\":\"A\",\"language\":\"pt-BR\"}"))
                .header("Content-Type", "application/json").build(), BodyHandlers.ofString());
        assertEquals(200, r.statusCode(), r.body());
        Matcher m = Pattern.compile("\"accessToken\"\\s*:\\s*\"([^\"]*)\"").matcher(r.body());
        assertTrue(m.find());
        access = m.group(1);
        userId = jdbc.queryForObject("select id from users where email = 'stats@example.com'", UUID.class);
        assertEquals(200, api("GET", "/api/gamification", null).statusCode());
    }

    @Test @Order(2)
    void financeSeriesWalksTheBalanceBackMonthByMonth() throws Exception {
        UUID acc = UUID.randomUUID();
        jdbc.update("insert into finance_accounts (id, user_id, name, kind, currency, initial_balance) values (?,?,?,?,?,?)", acc, userId, "Conta", "CHECKING", "BRL", 1000);
        jdbc.update("insert into finance_transactions (user_id, account_id, kind, amount, occurred_on) values (?,?, 'INCOME', 500, date_trunc('month', current_date)::date)", userId, acc);
        jdbc.update("insert into finance_transactions (user_id, account_id, kind, amount, occurred_on) values (?,?, 'EXPENSE', 200, (date_trunc('month', current_date) - interval '1 month')::date)", userId, acc);
        var r = api("GET", "/api/stats/finance?months=3", null);
        assertEquals(200, r.statusCode(), r.body());
        // today: 1000 + 500 - 200 = 1300; end of last month: 1300 - 500 = 800; month before: 800 + 200 = 1000
        assertTrue(r.body().matches("(?s).*\\\"income\\\":500(\\.0+)?,\\\"expense\\\":0(\\.0+)?,\\\"balance\\\":1300.*"), r.body());
        assertTrue(r.body().contains("\"balance\":800"), r.body());
        assertTrue(r.body().contains("\"balance\":1000"), r.body());
        assertEquals(3, r.body().split("\"month\"").length - 1);
    }

    @Test @Order(3)
    void routineTrainingAndBalanceAnswer() throws Exception {
        var habit = UUID.randomUUID();
        jdbc.update("insert into routine_habits (id, user_id, name, frequency, created_on) values (?,?,?,'DAILY', current_date - 30)", habit, userId, "Ler");
        for (int i = 0; i < 10; i++) jdbc.update("insert into routine_habit_logs (habit_id, user_id, day, status) values (?,?, current_date - ?, 'DONE')", habit, userId, i);
        jdbc.update("insert into training_sessions (user_id, day, kind, name, duration_min) values (?, current_date, 'BJJ', 'Treino', 60)", userId);
        var routine = api("GET", "/api/stats/routine?weeks=4", null);
        assertEquals(200, routine.statusCode(), routine.body());
        assertTrue(routine.body().contains("\"byWeekday\":["), routine.body());
        var training = api("GET", "/api/stats/training?weeks=4", null);
        assertEquals(200, training.statusCode(), training.body());
        assertTrue(training.body().contains("\"minutes\":60"), training.body());
        var bal = api("GET", "/api/stats/balance", null);
        assertEquals(200, bal.statusCode(), bal.body());
        assertTrue(bal.body().matches("(?s).*\"routine\":[1-9][0-9]?.*"), "10 of ~30 days done: " + bal.body());
    }

    @Test @Order(4)
    void periodSeriesGroupDaysAndEndOnTodaysBalance() throws Exception {
        var month = api("GET", "/api/stats/finance/series?period=month", null);
        assertEquals(200, month.statusCode(), month.body());
        assertEquals(30, month.body().split("\"start\"").length - 1, month.body());
        assertTrue(month.body().contains("\"step\":1"), month.body());
        assertTrue(month.body().matches("(?s).*\"balance\":1300(\\.0+)?\\}\\]\\}$"), "the last point is today's balance: " + month.body());
        var year = api("GET", "/api/stats/finance/series?period=year", null);
        assertEquals(24, year.body().split("\"start\"").length - 1, year.body());
        var routine = api("GET", "/api/stats/routine/series?period=quarter", null);
        assertEquals(200, routine.statusCode(), routine.body());
        assertTrue(routine.body().contains("\"step\":3") && routine.body().contains("\"byWeekday\":["), routine.body());
        var training = api("GET", "/api/stats/training/series?period=semester", null);
        assertEquals(200, training.statusCode(), training.body());
        assertTrue(training.body().contains("\"step\":7") && training.body().contains("\"minutes\":60"), training.body());
    }
}
