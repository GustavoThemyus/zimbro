package app.zimbro.prayer;

import static org.junit.jupiter.api.Assertions.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.time.Instant;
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
class PrayerIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access, other;
    static String pai, ave, novena, habitAny, habitAll;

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
    long tokens() { return jdbc.queryForObject("select tokens from gamification_profile where user_id = (select id from users where email = 'pray@example.com')", Long.class); }
    long xp() { return jdbc.queryForObject("select xp_routine from gamification_profile where user_id = (select id from users where email = 'pray@example.com')", Long.class); }
    String today() throws Exception { return first(api("GET", "/api/day", null).body(), "\"today\"\\s*:\\s*\"([^\"]*)\""); }
    String register(String email) throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"" + email + "\",\"password\":\"senha-forte-1\",\"displayName\":\"R\",\"language\":\"pt-BR\"}", "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        return first(r.body(), "\"accessToken\"\\s*:\\s*\"([^\"]*)\"");
    }

    String pray(String id, boolean on) throws Exception {
        var r = api("POST", "/api/prayers/" + id + "/pray", "{\"on\":" + on + "}");
        assertEquals(200, r.statusCode(), r.body());
        return r.body();
    }
    String prayer(String kind, String name, String extra) throws Exception {
        var r = api("POST", "/api/prayers", "{\"kind\":\"" + kind + "\",\"name\":\"" + name + "\",\"body\":\"Texto\"" + extra + "}");
        assertEquals(201, r.statusCode(), r.body());
        return id(r);
    }

    @Test @Order(1)
    void collectionValidationAndPack() throws Exception {
        access = register("pray@example.com");
        other = register("pray-other@example.com");
        assertEquals(400, api("POST", "/api/prayers", "{\"kind\":\"SPELL\",\"name\":\"X\"}").statusCode());
        assertEquals(400, api("POST", "/api/prayers", "{\"kind\":\"PRAYER\",\"name\":\" \"}").statusCode());
        assertEquals(400, api("POST", "/api/prayers", "{\"kind\":\"PRAYER\",\"name\":\"X\",\"beads\":0}").statusCode());
        assertEquals(400, api("POST", "/api/prayers", "{\"kind\":\"NOVENA\",\"name\":\"X\",\"days\":1}").statusCode());
        pai = prayer("PRAYER", "Pai-Nosso", ",\"packKey\":\"pai-nosso\"");
        // the same pack entry twice keeps one copy
        assertEquals(pai, prayer("PRAYER", "Pai-Nosso", ",\"packKey\":\"pai-nosso\""));
        ave = prayer("PRAYER", "Ave-Maria", ",\"beads\":10,\"purpose\":\"Dezena\"");
        novena = prayer("NOVENA", "Novena", ",\"days\":3");
        var list = api("GET", "/api/prayers", null).body();
        assertTrue(list.contains("\"beads\":10") && list.contains("\"purpose\":\"Dezena\"") && list.contains("\"packKey\":\"pai-nosso\""), list);
        // another user cannot see, pray or link mine
        assertFalse(as(other, "GET", "/api/prayers", null).body().contains("Pai-Nosso"));
        assertEquals(404, as(other, "POST", "/api/prayers/" + pai + "/pray", "{\"on\":true}").statusCode());
        assertEquals(404, as(other, "POST", "/api/routine/habits", "{\"name\":\"H\",\"frequency\":\"DAILY\",\"prayerIds\":[\"" + pai + "\"]}").statusCode());
    }

    @Test @Order(2)
    void prayingCompletesLinkedHabitsByTheirRule() throws Exception {
        var any = api("POST", "/api/routine/habits", "{\"name\":\"Rezar\",\"frequency\":\"DAILY\",\"prayerIds\":[\"" + pai + "\",\"" + ave + "\"]}");
        assertEquals(201, any.statusCode(), any.body());
        assertTrue(any.body().contains("\"prayerRule\":\"ANY\"") && any.body().contains(pai), any.body());
        habitAny = id(any);
        habitAll = id(api("POST", "/api/routine/habits", "{\"name\":\"Terço\",\"frequency\":\"DAILY\",\"prayerRule\":\"ALL\",\"prayerIds\":[\"" + pai + "\",\"" + ave + "\"]}"));
        long t0 = tokens();
        String r = pray(pai, true);
        // ANY: one prayer is enough; ALL still waits for the other
        assertTrue(r.contains("\"habitsDone\":[\"Rezar\"]") && r.contains("\"prayedToday\":true"), r);
        assertTrue(tokens() > t0, "the habit paid");
        long t1 = tokens();
        // praying it again changes nothing
        pray(pai, true);
        assertEquals(t1, tokens());
        r = pray(ave, true);
        assertTrue(r.contains("\"habitsDone\":[\"Terço\"]"), r);
        String d = today();
        assertEquals(2, jdbc.queryForObject("select count(*) from routine_habit_logs where day = ? and status = 'DONE' and habit_id in (?::uuid, ?::uuid)", Integer.class,
            java.sql.Date.valueOf(d), habitAny, habitAll));
        // the prayer itself pays nothing: unpraying gives nothing back and leaves the habit done
        long t2 = tokens();
        assertTrue(pray(ave, false).contains("\"prayedToday\":false"));
        assertEquals(t2, tokens());
        assertTrue(api("GET", "/api/prayers", null).body().contains("\"name\":\"Rezar\""), "linked habits are listed on the prayer");
        // an update without prayerIds keeps the links; an empty list clears them
        assertTrue(api("PUT", "/api/routine/habits/" + habitAny, "{\"name\":\"Rezar\",\"frequency\":\"DAILY\"}").body().contains(pai));
        assertTrue(api("PUT", "/api/routine/habits/" + habitAny, "{\"name\":\"Rezar\",\"frequency\":\"DAILY\",\"prayerIds\":[]}").body().contains("\"prayerIds\":[]"));
        assertEquals(400, api("PUT", "/api/routine/habits/" + habitAny, "{\"name\":\"Rezar\",\"frequency\":\"DAILY\",\"prayerRule\":\"SOME\"}").statusCode());
    }

    @Test @Order(3)
    void novenaCountsDaysAndAsksAfterAGap() throws Exception {
        String r = pray(novena, true);
        assertTrue(r.contains("\"prayed\":1") && r.contains("\"dayNow\":1") && r.contains("\"missed\":false"), r);
        // undoing today's day takes the run back
        assertTrue(pray(novena, false).contains("\"novena\":null"));
        pray(novena, true);
        // move the run two days back: a day was missed, so praying needs a choice first
        java.sql.Date d = java.sql.Date.valueOf(LocalDate.parse(today()).minusDays(3));
        jdbc.update("update novena_runs set started_on = ?, last_on = ? where prayer_id = ?::uuid", d, d, novena);
        jdbc.update("update prayer_logs set day = ? where prayer_id = ?::uuid", d, novena);
        assertTrue(api("GET", "/api/prayers", null).body().contains("\"missed\":true"));
        assertEquals(409, api("POST", "/api/prayers/" + novena + "/pray", "{\"on\":true}").statusCode());
        // continue: today is day 2
        assertTrue(api("POST", "/api/prayers/" + novena + "/novena", "{\"action\":\"continue\"}").body().contains("\"missed\":false"));
        assertTrue(pray(novena, true).contains("\"prayed\":2"));
        // restart: back to nothing; praying starts day 1
        jdbc.update("update novena_runs set last_on = ? where prayer_id = ?::uuid and finished_on is null", d, novena);
        jdbc.update("delete from prayer_logs where prayer_id = ?::uuid", novena);
        assertTrue(api("POST", "/api/prayers/" + novena + "/novena", "{\"action\":\"restart\"}").body().contains("\"novena\":null"));
        assertTrue(pray(novena, true).contains("\"prayed\":1"));
        // the last day finishes it
        jdbc.update("update novena_runs set prayed = 2, last_on = ? where prayer_id = ?::uuid and finished_on is null", java.sql.Date.valueOf(LocalDate.parse(today()).minusDays(1)), novena);
        jdbc.update("delete from prayer_logs where prayer_id = ?::uuid", novena);
        r = pray(novena, true);
        assertTrue(r.contains("\"prayed\":3") && r.contains("\"finishedOn\":\"" + today() + "\""), r);
        // finished: nothing in progress to continue
        assertEquals(404, api("POST", "/api/prayers/" + novena + "/novena", "{\"action\":\"continue\"}").statusCode());
        pray(pai, false);
        String fresh = prayer("NOVENA", "Outra", "");
        pray(fresh, true);
        assertEquals(400, api("POST", "/api/prayers/" + fresh + "/novena", "{\"action\":\"pause\"}").statusCode());
    }

    @Test @Order(4)
    void reorderAndDelete() throws Exception {
        var o = api("PUT", "/api/prayers/order", "{\"ids\":[\"" + novena + "\",\"" + ave + "\",\"" + pai + "\"]}");
        assertEquals(200, o.statusCode(), o.body());
        assertTrue(o.body().indexOf(novena) < o.body().indexOf(pai), o.body());
        assertEquals(404, as(other, "DELETE", "/api/prayers/" + ave, null).statusCode());
        assertEquals(204, api("DELETE", "/api/prayers/" + ave, null).statusCode());
        assertFalse(api("GET", "/api/routine/habits", null).body().contains(ave), "the link went with it");
    }
}
