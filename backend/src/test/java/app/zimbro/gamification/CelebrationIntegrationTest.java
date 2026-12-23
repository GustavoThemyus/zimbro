package app.zimbro.gamification;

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
class CelebrationIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access;

    HttpResponse<String> api(String method, String path, String body) throws Exception {
        var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .method(method, body == null ? BodyPublishers.noBody() : BodyPublishers.ofString(body))
                .header("Authorization", "Bearer " + access).header("Content-Type", "application/json");
        return http.send(b.build(), BodyHandlers.ofString());
    }
    static int num(String json, String path) {
        Matcher m = Pattern.compile(path + "\\D*?(\\d+)").matcher(json);
        assertTrue(m.find(), "no " + path + " in " + json);
        return Integer.parseInt(m.group(1));
    }
    void setXp(long xp) { jdbc.update("update gamification_profile set xp_finance = ?", xp); }

    @Test @Order(1)
    void firstSummaryStartsFromCurrentLevelWithoutAParty() throws Exception {
        var r = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/auth/register"))
                .POST(BodyPublishers.ofString("{\"email\":\"cel@example.com\",\"password\":\"senha-forte-1\",\"displayName\":\"C\",\"language\":\"pt-BR\"}"))
                .header("Content-Type", "application/json").build(), BodyHandlers.ofString());
        assertEquals(200, r.statusCode(), r.body());
        Matcher m = Pattern.compile("\"accessToken\"\\s*:\\s*\"([^\"]*)\"").matcher(r.body());
        assertTrue(m.find());
        access = m.group(1);

        api("GET", "/api/gamification", null); // creates the profile
        setXp(GamificationMath.xpAtLevelStart(37)); // jumped to 37 before ever being celebrated
        jdbc.update("update gamification_profile set level_celebrated = 0");
        var s = api("GET", "/api/gamification", null).body();
        assertEquals(37, num(s, "\"levelCelebrated\""), s);
        assertEquals(3, num(s, "\"rankIndex\""), s);
    }

    @Test @Order(2)
    void celebratedOnlyMovesForwardAndNeverPastTheRealLevel() throws Exception {
        setXp(GamificationMath.xpAtLevelStart(45));
        assertEquals(200, api("POST", "/api/gamification/celebrated", "{\"level\":40}").statusCode());
        assertEquals(40, num(api("GET", "/api/gamification", null).body(), "\"levelCelebrated\""));

        assertEquals(200, api("POST", "/api/gamification/celebrated", "{\"level\":38}").statusCode()); // lower: ignored
        assertEquals(40, num(api("GET", "/api/gamification", null).body(), "\"levelCelebrated\""));

        assertEquals(400, api("POST", "/api/gamification/celebrated", "{\"level\":46}").statusCode()); // not reached
        assertEquals(400, api("POST", "/api/gamification/celebrated", "{\"level\":0}").statusCode());
    }

    @Test @Order(3)
    void levelDropAfterPenaltyDoesNotLowerTheMarker() throws Exception {
        setXp(GamificationMath.xpAtLevelStart(45));
        api("POST", "/api/gamification/celebrated", "{\"level\":45}");
        setXp(GamificationMath.xpAtLevelStart(44)); // penalty took a level
        var s = api("GET", "/api/gamification", null).body();
        assertEquals(45, num(s, "\"levelCelebrated\""), s);
        assertEquals(4, num(s, "\"rankIndex\""), s);
    }
}
