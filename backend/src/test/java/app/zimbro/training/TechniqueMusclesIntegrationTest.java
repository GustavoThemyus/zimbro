package app.zimbro.training;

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
import app.zimbro.ai.AiModel;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@Testcontainers
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class TechniqueMusclesIntegrationTest {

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
                .POST(BodyPublishers.ofString("{\"email\":\"tech@example.com\",\"password\":\"senha-forte-1\",\"displayName\":\"A\",\"language\":\"pt-BR\"}"))
                .header("Content-Type", "application/json").build(), BodyHandlers.ofString());
        assertEquals(200, r.statusCode(), r.body());
        Matcher m = Pattern.compile("\"accessToken\"\\s*:\\s*\"([^\"]*)\"").matcher(r.body());
        assertTrue(m.find());
        access = m.group(1);
        userId = jdbc.queryForObject("select id from users where email = 'tech@example.com'", UUID.class);
        assertEquals(200, api("GET", "/api/gamification", null).statusCode());
    }

    @MockitoBean AiModel model;

    String id(String body) { Matcher m = Pattern.compile("\"id\":\"([0-9a-f-]{36})\"").matcher(body); assertTrue(m.find(), body); return m.group(1); }
    String today() throws Exception {
        Matcher m = Pattern.compile("\"today\"\\s*:\\s*\"([^\"]*)\"").matcher(api("GET", "/api/day", null).body());
        assertTrue(m.find());
        return m.group(1);
    }

    @Test @Order(2)
    void techniquesCrudAndValidation() throws Exception {
        var r = api("POST", "/api/training/techniques", "{\"name\":\"Armlock da guarda\",\"position\":\"SUBMISSION\",\"mastery\":3,\"affinity\":5}");
        assertEquals(201, r.statusCode(), r.body());
        String id = id(r.body());
        assertEquals(409, api("POST", "/api/training/techniques", "{\"name\":\"armlock da guarda\"}").statusCode(), "same name, any case");
        assertEquals(400, api("POST", "/api/training/techniques", "{\"name\":\"X\",\"mastery\":6}").statusCode());
        assertEquals(400, api("POST", "/api/training/techniques", "{\"name\":\"X\",\"position\":\"FLYING\"}").statusCode());
        var u = api("PUT", "/api/training/techniques/" + id, "{\"name\":\"Armlock da guarda fechada\",\"position\":\"SUBMISSION\",\"mastery\":4,\"affinity\":5,\"notes\":\"quadril alto\"}");
        assertEquals(200, u.statusCode(), u.body());
        assertTrue(u.body().contains("\"mastery\":4"));
        var list = api("GET", "/api/training/techniques", null);
        assertTrue(list.body().contains("Armlock da guarda fechada"));
        assertEquals(404, api("PUT", "/api/training/techniques/" + UUID.randomUUID(), "{\"name\":\"Y\"}").statusCode());
    }

    @Test @Order(3)
    void drillingInASessionUpdatesTheTechnique() throws Exception {
        String tid = id(api("POST", "/api/training/techniques", "{\"name\":\"Raspagem de gancho\",\"position\":\"SWEEP\"}").body());
        var s = api("POST", "/api/training/sessions", "{\"day\":\"" + today() + "\",\"kind\":\"BJJ\",\"bjjType\":\"TECHNIQUE\",\"durationMin\":60,\"techniqueIds\":[\"" + tid + "\"]}");
        assertEquals(201, s.statusCode(), s.body());
        var list = api("GET", "/api/training/techniques", null).body();
        assertTrue(list.contains("\"lastDrilledOn\":\"" + today() + "\""), list);
        assertTrue(list.contains("\"drilledCount\":1"), list);
        assertEquals(404, api("POST", "/api/training/sessions", "{\"day\":\"" + today() + "\",\"kind\":\"BJJ\",\"techniqueIds\":[\"" + UUID.randomUUID() + "\"]}").statusCode());
    }

    @Test @Order(4)
    void musclesAreGuessedCorrectedAndCounted() throws Exception {
        var s = api("POST", "/api/training/sessions", "{\"day\":\"" + today() + "\",\"kind\":\"STRENGTH\",\"sets\":[{\"exercise\":\"Supino reto\",\"reps\":10,\"weight\":60},{\"exercise\":\"Supino reto\",\"reps\":8,\"weight\":65},{\"exercise\":\"Agachamento\",\"reps\":8,\"weight\":80},{\"exercise\":\"Máquina misteriosa\",\"reps\":10,\"weight\":20}]}");
        assertEquals(201, s.statusCode(), s.body());
        String ex = api("GET", "/api/training/exercises", null).body();
        assertTrue(ex.contains("\"name\":\"Supino reto\",\"primary\":[\"chest\"]"), ex);
        assertTrue(ex.contains("\"name\":\"Máquina misteriosa\",\"primary\":[]"), ex);

        String stats = api("GET", "/api/stats/training?weeks=4", null).body();
        assertTrue(stats.contains("\"chest\":2"), "two bench sets: " + stats);
        assertTrue(stats.contains("\"arms\":1"), "triceps helps: half of two sets: " + stats);
        assertTrue(stats.contains("\"legs\":1"), stats);

        String mystery = jdbc.queryForObject("select id::text from training_exercises where name = 'Máquina misteriosa'", String.class);
        var fix = api("PUT", "/api/training/exercises/" + mystery + "/muscles", "{\"primary\":[\"lats\"],\"secondary\":[\"biceps\",\"nope\"]}");
        assertEquals(200, fix.statusCode(), fix.body());
        assertTrue(fix.body().contains("\"primary\":[\"lats\"],\"secondary\":[\"biceps\"],\"musclesSource\":\"MANUAL\""), fix.body());
        var back = api("PUT", "/api/training/exercises/" + mystery + "/muscles", "{\"auto\":true}");
        assertTrue(back.body().contains("\"musclesSource\":\"AUTO\""), back.body());
    }

    @Test @Order(5)
    void aiIdentifiesOnlyWhenConfiguredAndOn() throws Exception {
        String mystery = jdbc.queryForObject("select id::text from training_exercises where name = 'Máquina misteriosa'", String.class);
        when(model.configured()).thenReturn(true);
        assertEquals(403, api("POST", "/api/ai/exercise-muscles", "{\"exerciseId\":\"" + mystery + "\"}").statusCode(), "AI is off for training by default");
        jdbc.update("update user_settings set ai_training = true where user_id = ?", userId);
        when(model.generate(anyString(), contains("Máquina misteriosa"), eq(true))).thenReturn("{\"primary\":[\"lats\",\"wings\"],\"secondary\":[\"biceps\"]}");
        var r = api("POST", "/api/ai/exercise-muscles", "{\"exerciseId\":\"" + mystery + "\"}");
        assertEquals(200, r.statusCode(), r.body());
        assertTrue(r.body().contains("\"primary\":[\"lats\"],\"secondary\":[\"biceps\"],\"musclesSource\":\"AI\""), r.body());
        assertEquals(404, api("POST", "/api/ai/exercise-muscles", "{\"exerciseId\":\"" + UUID.randomUUID() + "\"}").statusCode());
    }
}
