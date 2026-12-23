package app.zimbro.routine;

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
import java.time.Instant;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@Testcontainers
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class AppointmentIntegrationTest {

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
                .POST(BodyPublishers.ofString("{\"email\":\"appt@example.com\",\"password\":\"senha-forte-1\",\"displayName\":\"A\",\"language\":\"pt-BR\"}"))
                .header("Content-Type", "application/json").build(), BodyHandlers.ofString());
        assertEquals(200, r.statusCode(), r.body());
        Matcher m = Pattern.compile("\"accessToken\"\\s*:\\s*\"([^\"]*)\"").matcher(r.body());
        assertTrue(m.find());
        access = m.group(1);
        userId = jdbc.queryForObject("select id from users where email = 'appt@example.com'", UUID.class);
        assertEquals(200, api("GET", "/api/gamification", null).statusCode());
    }

    @Autowired AppointmentService appointments;

    String today() throws Exception {
        Matcher m = Pattern.compile("\"today\"\\s*:\\s*\"([^\"]*)\"").matcher(api("GET", "/api/day", null).body());
        assertTrue(m.find());
        return m.group(1);
    }
    String id(String body) { Matcher m = Pattern.compile("\"id\":\"([0-9a-f-]{36})\"").matcher(body); assertTrue(m.find()); return m.group(1); }

    @Test @Order(2)
    void createListAndValidate() throws Exception {
        String t = today();
        var r = api("POST", "/api/routine/appointments", "{\"title\":\"Dentista\",\"description\":\"Limpeza\",\"location\":\"Centro\",\"priority\":\"HIGH\",\"startOn\":\"" + t + "\",\"time\":\"14:30\",\"remindMinutes\":60}");
        assertEquals(201, r.statusCode(), r.body());
        assertTrue(r.body().contains("\"today\":true"), r.body());
        var plain = api("POST", "/api/routine/appointments", "{\"title\":\"Sem lembrete\",\"startOn\":\"" + t + "\",\"repeatWeekdays\":\"1111111\"}");
        assertTrue(plain.body().contains("\"remindMinutes\":null"), "no reminder stays null: " + plain.body());
        api("DELETE", "/api/routine/appointments/" + id(plain.body()), null);
        assertTrue(r.body().contains("\"time\":\"14:30\""), r.body());
        assertEquals(400, api("POST", "/api/routine/appointments", "{\"title\":\"\",\"startOn\":\"" + t + "\"}").statusCode());
        assertEquals(400, api("POST", "/api/routine/appointments", "{\"title\":\"X\",\"startOn\":\"" + t + "\",\"repeatWeekdays\":\"0000000\"}").statusCode());
        assertEquals(400, api("POST", "/api/routine/appointments", "{\"title\":\"X\",\"startOn\":\"amanhã\"}").statusCode());
        var list = api("GET", "/api/routine/appointments", null);
        assertEquals(200, list.statusCode());
        assertTrue(list.body().contains("Dentista"));
    }

    @Test @Order(3)
    void repeatingUntilDoneAndPaysOnce() throws Exception {
        var r = api("POST", "/api/routine/appointments", "{\"title\":\"Ligar para o banco\",\"startOn\":\"" + today() + "\",\"repeatWeekdays\":\"1111111\"}");
        assertEquals(201, r.statusCode(), r.body());
        String id = id(r.body());
        long before = tokens();
        var done = api("POST", "/api/routine/appointments/" + id + "/done", null);
        assertEquals(200, done.statusCode(), done.body());
        assertTrue(done.body().contains("\"nextOn\":null"), "done ends it: " + done.body());
        assertEquals(before + AppointmentRules.TOKENS, tokens());
        api("POST", "/api/routine/appointments/" + id + "/reopen", null);
        assertEquals(before, tokens(), "reopening takes the reward back");
        api("POST", "/api/routine/appointments/" + id + "/done", null);
        assertEquals(before + AppointmentRules.TOKENS, tokens(), "done again pays the same, once");
    }

    @Test @Order(4)
    void otherUsersCannotTouchIt() throws Exception {
        UUID other = UUID.randomUUID();
        assertEquals(404, api("PUT", "/api/routine/appointments/" + other, "{\"title\":\"X\",\"startOn\":\"" + today() + "\"}").statusCode());
        assertEquals(404, api("POST", "/api/routine/appointments/" + other + "/done", null).statusCode());
    }

    @Test @Order(5)
    void reminderGoesOutOncePerDay() throws Exception {
        jdbc.update("update routine_appointments set last_reminded_on = null, at_time = null where user_id = ?", userId);
        // without a time the reminder is at 08:00; 23:00 of today in the user's zone is surely past it
        String zone = jdbc.queryForObject("select timezone from user_settings where user_id = ?", String.class, userId);
        Instant late = java.time.LocalDate.parse(today()).atTime(23, 0).atZone(java.time.ZoneId.of(zone)).toInstant();
        var first = appointments.dueReminders(late.plusSeconds(0));
        var second = appointments.dueReminders(late);
        long mine = first.stream().filter(d -> d.userId().equals(userId)).count();
        assertEquals(1, mine, "only the open one with a reminder");
        assertEquals(0, second.stream().filter(d -> d.userId().equals(userId)).count(), "not twice the same day");
        assertTrue(AppointmentService.payload(first.stream().filter(d -> d.userId().equals(userId)).findFirst().get()).contains("Dentista"));
    }
}
