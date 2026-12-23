package app.zimbro;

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
class ClosingIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access;
    static String day;
    static String firstQuestionId;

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

    @Test @Order(1)
    void setUp() throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"bia@example.com\",\"password\":\"senha-forte-1\",\"displayName\":\"Bia\",\"language\":\"pt-BR\"}", "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        access = first(r.body(), "\"accessToken\"\\s*:\\s*\"([^\"]*)\"");
        // closing time 00:00 so today is already closable whatever time the test runs
        var s = api("PUT", "/api/settings", "{\"theme\":\"dark\",\"language\":\"pt-BR\",\"timezone\":\"America/Sao_Paulo\",\"dayStartTime\":\"00:00\","
                + "\"closingTime\":\"00:00\",\"primaryCurrency\":\"BRL\",\"visibleCurrencies\":[\"BRL\"],\"accent\":\"orange\",\"appIcon\":\"light\","
                + "\"aiFinance\":true,\"aiRoutine\":true,\"aiTraining\":true,\"aiClosing\":true,\"onboarded\":true}");
        assertEquals(200, s.statusCode(), s.body());
        // regression: wall-clock times must be stored as typed, whatever the JVM time zone is
        assertEquals("00:00:00", jdbc.queryForObject("select closing_time::text from user_settings", String.class));
    }

    @Test @Order(2)
    void defaultQuestionsAreSeededAndEditable() throws Exception {
        var q = api("GET", "/api/closing/questions", null);
        assertEquals(200, q.statusCode(), q.body());
        assertTrue(q.body().contains("Você treinou hoje?"));
        firstQuestionId = first(q.body(), "\"id\"\\s*:\\s*\"([^\"]*)\"");

        var bad = api("POST", "/api/closing/questions", "{\"topic\":\"ROUTINE\",\"prompt\":\"x\",\"type\":\"TEXT\",\"positiveRule\":\"YES\"}");
        assertEquals(400, bad.statusCode());
        var ok = api("POST", "/api/closing/questions", "{\"topic\":\"ROUTINE\",\"prompt\":\"Meditou?\",\"type\":\"YESNO\",\"positiveRule\":\"YES\"}");
        assertEquals(201, ok.statusCode(), ok.body());
        var id = first(ok.body(), "\"id\"\\s*:\\s*\"([^\"]*)\"");
        assertEquals(204, api("DELETE", "/api/closing/questions/" + id, null).statusCode());
        assertEquals(404, api("DELETE", "/api/closing/questions/" + id, null).statusCode());
    }

    @Test @Order(3)
    void pendingHidesTheScoringRule() throws Exception {
        var p = api("GET", "/api/closing/pending", null);
        assertEquals(200, p.statusCode(), p.body());
        assertFalse(p.body().contains("positiveRule"), "the closing flow must not reveal what counts as positive");
        assertFalse(p.body().contains("threshold"));
        day = first(p.body(), "\"day\"\\s*:\\s*\"([^\"]*)\"");
        assertTrue(p.body().contains("\"topic\":\"TRAINING\""));
    }

    @Test @Order(4)
    void positiveAnswersRewardAndNegativeDoNot() throws Exception {
        // TRAINING: answer "no" to everything -> no reward
        var qs = api("GET", "/api/closing/questions", null).body();
        var training = jdbc.queryForList("select id, qtype from closing_questions where topic = 'TRAINING' and positive_rule = 'YES' order by position");
        String noAnswers = String.join(",", training.stream().map(m -> "{\"questionId\":\"" + m.get("id") + "\",\"value\":\"no\"}").toList());
        var no = api("POST", "/api/closing/submit", "{\"day\":\"" + day + "\",\"topic\":\"TRAINING\",\"answers\":[" + noAnswers + "]}");
        assertEquals(200, no.statusCode(), no.body());
        assertTrue(no.body().contains("\"rewarded\":false"), no.body());
        // answering again is rejected: the topic is closed for that day
        assertEquals(409, api("POST", "/api/closing/submit", "{\"day\":\"" + day + "\",\"topic\":\"TRAINING\",\"answers\":[]}").statusCode());

        // ROUTINE: "yes" to the habit question -> 1 positive
        var routine = jdbc.queryForList("select id from closing_questions where topic = 'ROUTINE' and positive_rule = 'YES'");
        String yes = "{\"questionId\":\"" + routine.get(0).get("id") + "\",\"value\":\"yes\"}";
        var r = api("POST", "/api/closing/submit", "{\"day\":\"" + day + "\",\"topic\":\"ROUTINE\",\"answers\":[" + yes + "]}");
        assertEquals(200, r.statusCode(), r.body());
        assertTrue(r.body().contains("\"rewarded\":true") && r.body().contains("\"tokens\":1"), r.body());

        var g = api("GET", "/api/gamification", null);
        assertTrue(g.body().contains("\"tokens\":1"), g.body());
        // invalid answer is rejected and nothing is stored
        var badId = routine.get(0).get("id");
        assertEquals(409, api("POST", "/api/closing/submit", "{\"day\":\"" + day + "\",\"topic\":\"ROUTINE\",\"answers\":[{\"questionId\":\"" + badId + "\",\"value\":\"yes\"}]}").statusCode());
    }

    @Test @Order(100)
    void monthShowsAnswersByQuestionAndDay() throws Exception {
        String month = day.substring(0, 7);
        var m = api("GET", "/api/closing/month?month=" + month, null);
        assertEquals(200, m.statusCode(), m.body());
        assertTrue(m.body().contains("\"month\":\"" + month + "\""), m.body());
        assertTrue(m.body().contains("{\"day\":\"" + day + "\",\"value\":\"yes\",\"positive\":true}"), "the routine yes: " + m.body());
        assertTrue(m.body().contains("{\"day\":\"" + day + "\",\"value\":\"no\",\"positive\":false}"), "a training no: " + m.body());
        assertEquals(200, api("GET", "/api/closing/month", null).statusCode(), "defaults to this month");
        assertEquals(400, api("GET", "/api/closing/month?month=" + java.time.YearMonth.parse(month).plusMonths(1), null).statusCode());
        assertEquals(400, api("GET", "/api/closing/month?month=banana", null).statusCode());
    }

    @Test @Order(5)
    void pushIsDisabledWithoutKeys() throws Exception {
        var c = api("GET", "/api/push/config", null);
        assertTrue(c.body().contains("\"enabled\":false"), c.body());
        assertEquals(409, api("POST", "/api/push/subscribe", "{\"endpoint\":\"https://x.example/1\",\"keys\":{\"p256dh\":\"a\",\"auth\":\"b\"}}").statusCode());
    }

    @Test @Order(6)
    void oldPendingDaysArePenalizedSlowlyAndOnlyOncePerDay() throws Exception {
        // give the user some tokens, then backdate the account so past days are pending
        jdbc.update("update gamification_profile set tokens = 50");
        jdbc.update("update users set created_at = now() - interval '6 days'");
        jdbc.update("update closing_questions set created_at = now() - interval '6 days'");
        var t1 = send("POST", "/internal/tick", null, "X-Tick-Secret", "dev-tick-secret");
        assertEquals(200, t1.statusCode(), t1.body());
        Long after1 = jdbc.queryForObject("select tokens from gamification_profile", Long.class);
        assertTrue(after1 < 50 && after1 >= 40, "penalty is gentle, got " + after1);
        send("POST", "/internal/tick", null, "X-Tick-Secret", "dev-tick-secret");
        Long after2 = jdbc.queryForObject("select tokens from gamification_profile", Long.class);
        assertEquals(after1, after2, "a second tick on the same day must not charge again");
    }
}
