package app.zimbro.training;

import static org.junit.jupiter.api.Assertions.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.time.LocalDate;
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
class TrainingIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access, other;
    static String routine, session1;

    HttpResponse<String> send(String method, String path, String body, String... headers) throws Exception {
        var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .method(method, body == null ? BodyPublishers.noBody() : BodyPublishers.ofString(body));
        for (int i = 0; i < headers.length; i += 2) b.header(headers[i], headers[i + 1]);
        return http.send(b.build(), BodyHandlers.ofString());
    }
    HttpResponse<String> api(String method, String path, String body) throws Exception { return as(access, method, path, body); }
    HttpResponse<String> as(String token, String method, String path, String body) throws Exception {
        return send(method, path, body, "Authorization", "Bearer " + token, "Content-Type", "application/json");
    }
    static String first(String s, String regex) {
        Matcher m = Pattern.compile(regex).matcher(s);
        assertTrue(m.find(), "no match for " + regex + " in " + s);
        return m.group(1);
    }
    String id(HttpResponse<String> r) { return first(r.body(), "\"id\"\\s*:\\s*\"([^\"]*)\""); }
    long tokens() { return jdbc.queryForObject("select tokens from gamification_profile where user_id = (select id from users where email = 'tr@example.com')", Long.class); }
    String today() throws Exception { return first(api("GET", "/api/day", null).body(), "\"today\"\\s*:\\s*\"([^\"]*)\""); }
    String register(String email) throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"" + email + "\",\"password\":\"senha-forte-1\",\"displayName\":\"T\",\"language\":\"pt-BR\"}", "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        return first(r.body(), "\"accessToken\"\\s*:\\s*\"([^\"]*)\"");
    }
    String strength(String day, String sets) { return "{\"day\":\"" + day + "\",\"kind\":\"STRENGTH\",\"name\":\"A\",\"sets\":" + sets + "}"; }

    @Test @Order(1)
    void validationAndSettings() throws Exception {
        access = register("tr@example.com");
        other = register("tr-other@example.com");
        String d = today();
        assertEquals(400, api("POST", "/api/training/sessions", "{\"day\":\"" + d + "\",\"kind\":\"YOGA\"}").statusCode());
        assertEquals(400, api("POST", "/api/training/sessions", "{\"day\":\"2999-01-01\",\"kind\":\"BJJ\"}").statusCode(), "future");
        assertEquals(400, api("POST", "/api/training/sessions", "{\"day\":\"2000-01-01\",\"kind\":\"BJJ\"}").statusCode(), "too old");
        assertEquals(400, api("POST", "/api/training/sessions", "{\"day\":\"" + d + "\",\"kind\":\"BJJ\",\"bjjType\":\"DANCE\"}").statusCode());
        assertEquals(400, api("POST", "/api/training/sessions", "{\"day\":\"" + d + "\",\"kind\":\"BJJ\",\"durationMin\":0}").statusCode());
        assertEquals(400, api("POST", "/api/training/sessions", strength(d, "[{\"exercise\":\"Supino\",\"reps\":0,\"weight\":50}]")).statusCode());
        assertEquals(400, api("POST", "/api/training/sessions", strength(d, "[{\"exercise\":\"Supino\",\"reps\":5,\"weight\":5000}]")).statusCode());
        assertEquals(400, api("POST", "/api/training/sessions", "{\"day\":\"" + d + "\",\"kind\":\"BJJ\",\"sets\":[{\"exercise\":\"x\",\"reps\":1,\"weight\":1}]}").statusCode(), "sets only on strength");
        assertEquals(400, api("PUT", "/api/training/settings", "{\"weeklyGoal\":9,\"belt\":\"WHITE\",\"stripes\":0}").statusCode());
        assertEquals(400, api("PUT", "/api/training/settings", "{\"weeklyGoal\":3,\"belt\":\"PINK\",\"stripes\":0}").statusCode());
        assertEquals(200, api("PUT", "/api/training/settings", "{\"weeklyGoal\":3,\"belt\":\"BLUE\",\"stripes\":2}").statusCode());
    }

    @Test @Order(2)
    void routinesReuseExercisesCaseInsensitively() throws Exception {
        var r = api("POST", "/api/training/routines", "{\"name\":\"Treino A\",\"exercises\":[\"Supino\",\"supino\",\"Agachamento\"]}");
        assertEquals(201, r.statusCode(), r.body());
        routine = id(r);
        assertEquals(2, r.body().split("\"name\":\"(Supino|Agachamento)\"", -1).length - 1, r.body());
        assertEquals(2, jdbc.queryForObject("select count(*) from training_exercises where user_id = (select id from users where email = 'tr@example.com')", Integer.class));
        assertEquals(400, api("POST", "/api/training/routines", "{\"name\":\" \"}").statusCode());
    }

    @Test @Order(3)
    void firstLogIsBaselineThenRecordPaysOnceAndDailyCapApplies() throws Exception {
        String d = today();
        long t0 = tokens();
        var s1 = api("POST", "/api/training/sessions", strength(d, "[{\"exercise\":\"Supino\",\"reps\":5,\"weight\":80},{\"exercise\":\"Supino\",\"reps\":5,\"weight\":80}]"));
        assertEquals(201, s1.statusCode(), s1.body());
        session1 = first(s1.body(), "\"session\":\\{\"id\":\"([^\"]*)\"");
        assertTrue(s1.body().contains("\"records\":[]"), "first log is only a baseline: " + s1.body());
        long t1 = tokens();
        assertTrue(t1 > t0, "session reward");

        var s2 = api("POST", "/api/training/sessions", strength(d, "[{\"exercise\":\"Supino\",\"reps\":5,\"weight\":90}]"));
        assertTrue(s2.body().contains("\"records\":[\"Supino\"]"), "heavier set is a record: " + s2.body());
        long t2 = tokens();
        assertTrue(t2 - t1 > t1 - t0, "session + record pays more than a session alone");

        var s3 = api("POST", "/api/training/sessions", strength(d, "[{\"exercise\":\"Supino\",\"reps\":5,\"weight\":100}]"));
        assertTrue(s3.body().contains("\"reward\":{\"tokens\":0,\"xp\":0}") || s3.body().contains("\"records\":[\"Supino\"]"), s3.body());
        // third session of the day: session reward is capped, a record can still pay
        long t3 = tokens();
        var s4 = api("POST", "/api/training/sessions", strength(d, "[{\"exercise\":\"Supino\",\"reps\":5,\"weight\":90}]"));
        assertEquals(t3, tokens(), "no record and no session reward left today: " + s4.body());
    }

    long xp(String col) { return jdbc.queryForObject("select " + col + " from gamification_profile where user_id = (select id from users where email = 'tr@example.com')", Long.class); }

    @Test @Order(4)
    void bjjSessionRaisesOnlyTheJiuJitsuLevel() throws Exception {
        String y = java.time.LocalDate.parse(today()).minusDays(1).toString(); // today's session rewards are already capped
        long gym = xp("xp_training"), bjj = xp("xp_bjj");
        var r = api("POST", "/api/training/sessions", "{\"day\":\"" + y + "\",\"kind\":\"BJJ\",\"bjjType\":\"TECHNIQUE\",\"durationMin\":60}");
        assertEquals(201, r.statusCode(), r.body());
        assertEquals(gym, xp("xp_training"), "the gym level does not move");
        assertEquals(bjj + 8, xp("xp_bjj"), "the jiu-jitsu level gets the session XP");
        assertTrue(api("GET", "/api/gamification", null).body().contains("\"bjj\":{\"level\""));
        jdbc.update("delete from training_sessions where day = ?::date and user_id = (select id from users where email = 'tr@example.com')", y); // later tests count this week's days
    }

    @Test @Order(4)
    void bjjSessionAndHistory() throws Exception {
        var r = api("POST", "/api/training/sessions", "{\"day\":\"" + today() + "\",\"kind\":\"BJJ\",\"bjjType\":\"SPARRING\",\"durationMin\":90,\"notes\":\"Passagem de guarda\"}");
        assertEquals(201, r.statusCode(), r.body());
        assertTrue(r.body().contains("\"bjjType\":\"SPARRING\""), r.body());
        var ex = api("GET", "/api/training/exercises", null).body();
        String supino = first(ex, "\"id\":\"([^\"]*)\",\"name\":\"Supino\"");
        var h = api("GET", "/api/training/exercises/" + supino + "/history", null);
        assertEquals(200, h.statusCode(), h.body());
        assertTrue(h.body().contains("\"points\":[{"), h.body());
        assertTrue(h.body().contains("\"lastSets\":[{"), h.body());
    }

    @Test @Order(5)
    void overviewCountsDistinctDaysAndSettlesLastWeekOnce() throws Exception {
        String d = today();
        var o = api("GET", "/api/training/overview", null);
        assertEquals(200, o.statusCode(), o.body());
        assertTrue(o.body().contains("\"weekDays\":1"), "several sessions on one day count as one day: " + o.body());
        // the week so far: five strength sets, one jiu-jitsu session of 90 minutes
        assertTrue(o.body().contains("\"sets\":5,\"bjj\":1}"), o.body());
        assertTrue(Integer.parseInt(first(o.body(), "\"minutes\":(\\d+)")) >= 90, o.body());
        LocalDate monday = LocalDate.parse(d).with(java.time.DayOfWeek.MONDAY);
        LocalDate lastMonday = monday.minusWeeks(1);
        for (int k = 0; k < 3; k++)
            jdbc.update("insert into training_sessions (user_id, day, kind) values ((select id from users where email = 'tr@example.com'), ?, 'OTHER')", java.sql.Date.valueOf(lastMonday.plusDays(k)));
        long before = tokens();
        api("GET", "/api/training/overview", null);
        long after = tokens();
        assertTrue(after > before, "last week met the goal of 3 days");
        api("GET", "/api/training/overview", null);
        assertEquals(after, tokens(), "paid once");
    }

    @Test @Order(6)
    void closingYesRecordsASimpleSessionWithoutDuplicating() throws Exception {
        String y = LocalDate.parse(today()).minusDays(2).toString();
        jdbc.update("update users set created_at = now() - interval '9 days' where email = 'tr@example.com'");
        api("GET", "/api/closing/pending", null);
        jdbc.update("update closing_questions set created_at = now() - interval '9 days' where user_id = (select id from users where email = 'tr@example.com')");
        var p = api("GET", "/api/closing/pending", null);
        String q = first(p.body(), "\"topic\":\"TRAINING\",\"questions\":\\[\\{\"id\":\"([^\"]*)\"");
        var ans = api("POST", "/api/closing/submit", "{\"day\":\"" + y + "\",\"topic\":\"TRAINING\",\"answers\":[{\"questionId\":\"" + q + "\",\"value\":\"yes\"}]}");
        assertEquals(200, ans.statusCode(), ans.body());
        assertEquals(1, jdbc.queryForObject("select count(*) from training_sessions where source = 'CLOSING' and day = ? and user_id = (select id from users where email = 'tr@example.com')", Integer.class, java.sql.Date.valueOf(y)));
    }

    @Test @Order(7)
    void otherUserIsolation() throws Exception {
        assertEquals(404, as(other, "DELETE", "/api/training/sessions/" + session1, null).statusCode());
        assertEquals(404, as(other, "PUT", "/api/training/routines/" + routine, "{\"name\":\"x\"}").statusCode());
        assertEquals(404, as(other, "DELETE", "/api/training/routines/" + routine, null).statusCode());
        assertFalse(as(other, "GET", "/api/training/overview", null).body().contains("Supino"));
        assertEquals(204, api("DELETE", "/api/training/sessions/" + session1, null).statusCode());
        assertEquals(204, api("DELETE", "/api/training/routines/" + routine, null).statusCode());
    }
}
