package app.zimbro.water;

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
class WaterIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access;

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
    static String id(HttpResponse<String> r) { return first(r.body(), "\"id\"\\s*:\\s*\"([^\"]*)\""); }
    long tokens() { return jdbc.queryForObject("select tokens from gamification_profile where user_id = (select id from users where email = 'water@example.com')", Long.class); }
    String register(String email) throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"" + email + "\",\"password\":\"senha-forte-1\",\"displayName\":\"G\",\"language\":\"pt-BR\"}", "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        return first(r.body(), "\"accessToken\"\\s*:\\s*\"([^\"]*)\"");
    }

    long xp() { return jdbc.queryForObject("select xp_routine from gamification_profile where user_id = (select id from users where email = 'water@example.com')", Long.class); }

    @Test @Order(1)
    void drinkingUpToTheGoalPaysOnceAndUndoingTakesItBack() throws Exception {
        access = register("water@example.com");
        var s = api("GET", "/api/water", null);
        assertEquals(200, s.statusCode(), s.body());
        assertTrue(s.body().contains("\"goalMl\":2000") && s.body().contains("\"totalMl\":0"), s.body());
        assertEquals(400, api("PUT", "/api/water/goal", "{\"ml\":100}").statusCode());
        assertEquals(400, api("POST", "/api/water", "{\"ml\":0}").statusCode());
        assertEquals(200, api("PUT", "/api/water/goal", "{\"ml\":1000}").statusCode());
        long t0 = tokens();
        var a = api("POST", "/api/water", "{\"ml\":500}");
        assertTrue(a.body().contains("\"totalMl\":500") && a.body().contains("\"reached\":false"), a.body());
        assertEquals(t0, tokens());
        var b = api("POST", "/api/water", "{\"ml\":500}");
        assertTrue(b.body().contains("\"reached\":true") && b.body().contains("\"streak\":1"), b.body());
        long t1 = tokens();
        assertTrue(t1 > t0);
        api("POST", "/api/water", "{\"ml\":250}");
        assertEquals(t1, tokens(), "paid once a day");
        // undo the last two: below the goal again, the reward goes back
        String body = api("GET", "/api/water", null).body();
        java.util.List<String> ids = new java.util.ArrayList<>();
        Matcher m = Pattern.compile("\"id\":\"([^\"]*)\"").matcher(body);
        while (m.find()) ids.add(m.group(1));
        assertEquals(3, ids.size(), body);
        api("DELETE", "/api/water/" + ids.get(2), null);
        assertEquals(t1, tokens(), "still at the goal");
        var back = api("DELETE", "/api/water/" + ids.get(1), null);
        assertTrue(back.body().contains("\"totalMl\":500"), back.body());
        assertEquals(t0, tokens());
        // lowering the goal to where it stands reaches it
        var g = api("PUT", "/api/water/goal", "{\"ml\":500}");
        assertTrue(g.body().contains("\"reached\":true"), g.body());
        assertEquals(t1, tokens());
        // someone else's entry is not found
        String other = register("water-other@example.com");
        assertEquals(404, as(other, "DELETE", "/api/water/" + ids.get(0), null).statusCode());
    }

    @Test @Order(2)
    void financeGoalTakesMoneyOutAndReopens() throws Exception {
        var g = api("POST", "/api/finance/goals", "{\"name\":\"Viagem\",\"currency\":\"BRL\",\"target\":100}");
        assertEquals(201, g.statusCode(), g.body());
        String id = id(g);
        long t0 = tokens();
        var done = api("POST", "/api/finance/goals/" + id + "/contribute", "{\"amount\":100}");
        assertTrue(done.body().contains("\"completed\":true"), done.body());
        long t1 = tokens();
        assertEquals(400, api("POST", "/api/finance/goals/" + id + "/withdraw", "{\"amount\":150}").statusCode());
        assertEquals(400, api("POST", "/api/finance/goals/" + id + "/withdraw", "{\"amount\":0}").statusCode());
        var w = api("POST", "/api/finance/goals/" + id + "/withdraw", "{\"amount\":40}");
        assertEquals(200, w.statusCode(), w.body());
        assertTrue(w.body().contains("\"saved\":60") && w.body().contains("\"completedOn\":null"), w.body());
        assertTrue(tokens() < t1, "completion reward given back");
        assertTrue(tokens() >= t0);
        assertEquals(404, as(register("water-third@example.com"), "POST", "/api/finance/goals/" + id + "/withdraw", "{\"amount\":1}").statusCode());
    }

    @Test @Order(3)
    void aHabitLinkedToWaterLogsItWhenDone() throws Exception {
        assertEquals(400, api("POST", "/api/routine/habits", "{\"name\":\"Agua\",\"frequency\":\"DAILY\",\"waterMl\":10}").statusCode());
        var h = api("POST", "/api/routine/habits", "{\"name\":\"Beber 1L de manhã\",\"frequency\":\"DAILY\",\"waterMl\":1000}");
        assertTrue(h.statusCode() < 300 && h.body().contains("\"waterMl\":1000"), h.body());
        String hid = id(h);
        String today = first(api("GET", "/api/routine/overview", null).body(), "\"today\"\\s*:\\s*\"([^\"]*)\"");
        int before = Integer.parseInt(first(api("GET", "/api/water", null).body(), "\"totalMl\":(\\d+)"));
        api("POST", "/api/routine/habits/" + hid + "/check", "{\"day\":\"" + today + "\",\"status\":\"DONE\"}");
        var w = api("GET", "/api/water", null).body();
        assertEquals(before + 1000, Integer.parseInt(first(w, "\"totalMl\":(\\d+)")), w);
        assertTrue(w.contains("\"habitId\":\"" + hid + "\""), w);
        // marking it again does not log twice; unmarking takes it back
        api("POST", "/api/routine/habits/" + hid + "/check", "{\"day\":\"" + today + "\",\"status\":\"DONE\"}");
        assertEquals(before + 1000, Integer.parseInt(first(api("GET", "/api/water", null).body(), "\"totalMl\":(\\d+)")));
        api("POST", "/api/routine/habits/" + hid + "/check", "{\"day\":\"" + today + "\",\"status\":\"NONE\"}");
        assertEquals(before, Integer.parseInt(first(api("GET", "/api/water", null).body(), "\"totalMl\":(\\d+)")));
        // turning the link off (0) keeps the habit plain
        var off = api("PUT", "/api/routine/habits/" + hid, "{\"name\":\"Beber 1L de manhã\",\"frequency\":\"DAILY\",\"waterMl\":0}");
        assertTrue(off.body().contains("\"waterMl\":null"), off.body());
    }
}
