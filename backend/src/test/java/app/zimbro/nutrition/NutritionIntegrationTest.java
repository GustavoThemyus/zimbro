package app.zimbro.nutrition;

import app.zimbro.ai.AiModel;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@Testcontainers
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT, properties = "zimbro.ai.daily-limit=8")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class NutritionIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @MockitoBean AiModel model;
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access, second;

    @BeforeEach void configured() { when(model.configured()).thenReturn(true); }

    HttpResponse<String> send(String method, String path, String body, String... headers) throws Exception {
        var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .method(method, body == null ? BodyPublishers.noBody() : BodyPublishers.ofString(body));
        for (int i = 0; i < headers.length; i += 2) b.header(headers[i], headers[i + 1]);
        return http.send(b.build(), BodyHandlers.ofString());
    }
    HttpResponse<String> as(String token, String method, String path, String body) throws Exception {
        return send(method, path, body, "Authorization", "Bearer " + token, "Content-Type", "application/json");
    }
    HttpResponse<String> api(String method, String path, String body) throws Exception { return as(access, method, path, body); }
    static String first(String s, String regex) {
        Matcher m = Pattern.compile(regex).matcher(s);
        assertTrue(m.find(), "no match for " + regex + " in " + s);
        return m.group(1);
    }
    String register(String email, String name) throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"" + email + "\",\"password\":\"senha-forte-1\",\"displayName\":\"" + name + "\",\"language\":\"pt-BR\"}", "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        return first(r.body(), "\"accessToken\"\\s*:\\s*\"([^\"]*)\"");
    }
    void on(String email, String... cols) {
        for (String c : cols) jdbc.update("update user_settings set " + c + " = true where user_id = (select id from users where email = ?)", email);
    }

    @Test @Order(1)
    void profileGivesTheTargetAndValidates() throws Exception {
        access = register("food@example.com", "Pessoa Comida");
        var empty = api("GET", "/api/nutrition/day", null);
        assertEquals(200, empty.statusCode(), empty.body());
        assertTrue(empty.body().contains("\"profile\":null") && empty.body().contains("\"target\":null"), empty.body());

        int year = java.time.LocalDate.now().getYear() - 30;
        String p = "{\"sex\":\"M\",\"birthDate\":\"" + year + "-01-01\",\"heightCm\":180,\"weightKg\":80,\"activity\":\"MODERATE\",\"goal\":\"KEEP\"}";
        var saved = api("PUT", "/api/nutrition/profile", p);
        assertEquals(200, saved.statusCode(), saved.body());
        assertTrue(saved.body().contains("\"kcal\":2759"), saved.body());
        assertTrue(saved.body().contains("\"bmr\":1780"), saved.body());
        assertEquals(1, jdbc.queryForObject("select count(*) from weight_log where user_id = (select id from users where email = 'food@example.com')", Integer.class));

        assertEquals(400, api("PUT", "/api/nutrition/profile", p.replace("180", "90")).statusCode(), "height range");
        assertEquals(400, api("PUT", "/api/nutrition/profile", p.replace("\"M\"", "\"X\"")).statusCode(), "sex");
        assertEquals(400, api("PUT", "/api/nutrition/profile", p.replace("MODERATE", "COUCH")).statusCode(), "activity");
        assertEquals(400, api("PUT", "/api/nutrition/profile", p.replace(year + "-01-01", (year + 25) + "-01-01")).statusCode(), "too young");
    }

    @Test @Order(2)
    void entriesAddUpEditAndStayPrivate() throws Exception {
        var add = api("POST", "/api/nutrition/entries", "{\"items\":[{\"meal\":\"BREAKFAST\",\"name\":\"Ovos mexidos\",\"qty\":\"2 unidades\",\"kcal\":180,\"protein\":12.4,\"carbs\":1,\"fat\":14},"
            + "{\"meal\":\"BREAKFAST\",\"name\":\"Pão francês\",\"qty\":\"1 unidade\",\"kcal\":140,\"protein\":4.5,\"carbs\":28,\"fat\":1.5}]}");
        assertEquals(200, add.statusCode(), add.body());
        assertTrue(add.body().contains("\"totals\":{\"kcal\":320,\"protein\":16.9,\"carbs\":29.0,\"fat\":15.5}"), add.body());
        String id = first(add.body(), "\"id\":\"([0-9a-f-]{36})\",\"meal\":\"BREAKFAST\",\"name\":\"Ovos");

        var edit = api("PUT", "/api/nutrition/entries/" + id, "{\"meal\":\"LUNCH\",\"name\":\"Ovos cozidos\",\"qty\":\"3\",\"kcal\":210,\"protein\":18}");
        assertEquals(200, edit.statusCode(), edit.body());
        assertTrue(edit.body().contains("\"kcal\":350"), edit.body());

        assertEquals(400, api("POST", "/api/nutrition/entries", "{\"items\":[{\"meal\":\"BRUNCH\",\"name\":\"x\",\"kcal\":10}]}").statusCode());
        assertEquals(400, api("POST", "/api/nutrition/entries", "{\"items\":[{\"meal\":\"LUNCH\",\"name\":\"x\",\"kcal\":9000}]}").statusCode());
        assertEquals(400, api("POST", "/api/nutrition/entries", "{\"items\":[]}").statusCode());
        assertEquals(400, api("GET", "/api/nutrition/day?day=2999-01-01", null).statusCode(), "no future days");

        // someone else can't see, edit or delete it
        second = register("other-food@example.com", "Outra Pessoa");
        assertFalse(as(second, "GET", "/api/nutrition/day", null).body().contains("Ovos"));
        assertEquals(404, as(second, "DELETE", "/api/nutrition/entries/" + id, null).statusCode());
        assertEquals(404, as(second, "PUT", "/api/nutrition/entries/" + id, "{\"meal\":\"LUNCH\",\"name\":\"x\",\"kcal\":1}").statusCode());

        var del = api("DELETE", "/api/nutrition/entries/" + id, null);
        assertEquals(200, del.statusCode(), del.body());
        assertTrue(del.body().contains("\"kcal\":140"), del.body());
    }

    @Test @Order(3)
    void mealFromTextIsADraftBehindItsOwnSwitch() throws Exception {
        var off = api("POST", "/api/ai/food", "{\"text\":\"2 ovos e 1 pão\"}");
        assertEquals(403, off.statusCode(), "the food AI starts off");
        verify(model, never()).generate(anyString(), anyString(), anyBoolean());
        on("food@example.com", "ai_food");
        when(model.generate(anyString(), contains("Sentence: 2 ovos e 1 pão"), eq(true)))
            .thenReturn("{\"meal\":\"BREAKFAST\",\"items\":[{\"name\":\"Ovo\",\"qty\":\"2 unidades\",\"kcal\":156,\"protein\":12.6,\"carbs\":1.2,\"fat\":10.6},{\"name\":\"\",\"kcal\":5},{\"name\":\"Pão francês\",\"qty\":\"1\",\"kcal\":135,\"protein\":4,\"carbs\":27,\"fat\":-3}]}");
        var r = api("POST", "/api/ai/food", "{\"text\":\"2 ovos e 1 pão\"}");
        assertEquals(200, r.statusCode(), r.body());
        assertTrue(r.body().contains("\"meal\":\"BREAKFAST\""), r.body());
        assertTrue(r.body().contains("\"name\":\"Ovo\"") && r.body().contains("\"name\":\"Pão francês\""), r.body());
        assertFalse(r.body().contains("\"kcal\":5"), "nameless items are dropped: " + r.body());
        assertTrue(r.body().contains("\"fat\":0.0"), "negative grams become 0: " + r.body());
        var prompt = ArgumentCaptor.forClass(String.class);
        verify(model).generate(anyString(), prompt.capture(), eq(true));
        assertFalse(prompt.getValue().contains("food@example.com") || prompt.getValue().contains("Comida"), "no identity in the prompt");
        assertFalse(api("GET", "/api/nutrition/day", null).body().contains("Pão francês\",\"qty\":\"1\""), "nothing saved by the draft");

        when(model.generate(anyString(), contains("Sentence: nada"), eq(true))).thenReturn("not json");
        assertEquals(422, api("POST", "/api/ai/food", "{\"text\":\"nada\"}").statusCode());
    }
}
