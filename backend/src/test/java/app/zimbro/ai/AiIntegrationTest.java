package app.zimbro.ai;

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
class AiIntegrationTest {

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
    void offByDefaultAndGatedByTheModuleSwitch() throws Exception {
        when(model.configured()).thenReturn(true);
        access = register("ai@example.com", "Pessoa Secreta");
        assertTrue(api("GET", "/api/settings", null).body().contains("\"aiFinance\":false"), "AI starts off");
        var r = api("POST", "/api/ai/insight", "{\"module\":\"FINANCE\"}");
        assertEquals(403, r.statusCode(), r.body());
        assertTrue(r.body().contains("ai_disabled"), r.body());
        verify(model, never()).generate(anyString(), anyString(), anyBoolean());
        assertEquals(400, api("POST", "/api/ai/insight", "{\"module\":\"BANK\"}").statusCode());
    }

    @Test @Order(2)
    void insightSendsOnlyAggregatesNeverIdentity() throws Exception {
        on("ai@example.com", "ai_finance");
        when(model.generate(anyString(), anyString(), anyBoolean())).thenReturn("- Gaste um pouco menos em lazer.");
        var r = api("POST", "/api/ai/insight", "{\"module\":\"FINANCE\"}");
        assertEquals(200, r.statusCode(), r.body());
        assertTrue(r.body().contains("Gaste um pouco menos"), r.body());
        var prompt = ArgumentCaptor.forClass(String.class);
        verify(model).generate(anyString(), prompt.capture(), eq(false));
        assertTrue(prompt.getValue().contains("FINANCE"));
        assertFalse(prompt.getValue().contains("ai@example.com"));
        assertFalse(prompt.getValue().contains("Secreta"));
        assertEquals(403, api("POST", "/api/ai/insight", "{\"module\":\"TRAINING\"}").statusCode(), "other modules stay off");
    }

    @Test @Order(3)
    void expenseFromTextIsADraftAndAccountNamesStayOnTheServer() throws Exception {
        api("POST", "/api/finance/accounts", "{\"name\":\"Itaú Reservado\",\"kind\":\"CHECKING\",\"currency\":\"BRL\",\"initialBalance\":100}");
        when(model.generate(anyString(), contains("Sentence: mercado 89,90"), eq(true)))
            .thenReturn("{\"amount\":89.9,\"kind\":\"EXPENSE\",\"category\":\"alimentação\",\"note\":\"Mercado\",\"date\":\"yesterday\"}");
        var r = api("POST", "/api/ai/expense", "{\"text\":\"mercado 89,90\"}");
        assertEquals(200, r.statusCode(), r.body());
        assertTrue(r.body().contains("\"amount\":89.90"), r.body());
        assertTrue(r.body().contains("\"kind\":\"EXPENSE\""), r.body());
        assertFalse(r.body().contains("\"categoryId\":null"), "category matched ignoring case: " + r.body());
        assertTrue(r.body().contains("\"accountId\":null"), r.body());
        var prompt = ArgumentCaptor.forClass(String.class);
        verify(model, atLeastOnce()).generate(anyString(), prompt.capture(), eq(true));
        assertFalse(prompt.getValue().contains("Reservado"), "account names are never sent");
        assertEquals(0, jdbc.queryForObject("select count(*) from finance_transactions", Integer.class), "a draft is not saved");

        when(model.generate(anyString(), contains("itaú reservado"), eq(true))).thenReturn("{\"amount\":\"12.5\",\"kind\":\"INCOME\",\"category\":\"Inventada\",\"note\":\"x\",\"date\":\"today\"}");
        var m = api("POST", "/api/ai/expense", "{\"text\":\"recebi 12,50 no itaú reservado\"}");
        assertEquals(200, m.statusCode(), m.body());
        assertFalse(m.body().contains("\"accountId\":null"), "account matched locally from the user's own text: " + m.body());
        assertTrue(m.body().contains("\"categoryId\":null"), "unknown category is dropped: " + m.body());
    }

    @Test @Order(4)
    void badModelAnswersBecomeCleanErrors() throws Exception {
        when(model.generate(anyString(), contains("lixo"), eq(true))).thenReturn("isto não é json");
        assertEquals(422, api("POST", "/api/ai/expense", "{\"text\":\"lixo\"}").statusCode());
        when(model.generate(anyString(), contains("negativo"), eq(true))).thenReturn("{\"amount\":-5,\"kind\":\"EXPENSE\"}");
        assertEquals(422, api("POST", "/api/ai/expense", "{\"text\":\"negativo\"}").statusCode());
        when(model.generate(anyString(), contains("falha"), eq(true))).thenThrow(new AiModel.AiFailure("boom"));
        assertEquals(502, api("POST", "/api/ai/expense", "{\"text\":\"falha\"}").statusCode());
        assertEquals(400, api("POST", "/api/ai/expense", "{\"text\":\"  \"}").statusCode());
    }

    @Test @Order(5)
    void suggestionsAreSanitisedDrafts() throws Exception {
        on("ai@example.com", "ai_training", "ai_routine");
        when(model.generate(anyString(), contains("Goal: ganhar massa"), eq(true))).thenReturn(
            "{\"routines\":[{\"name\":\"Treino A\",\"exercises\":[\"Supino\",\"supino\",\"Agachamento\"]},{\"name\":\"\",\"exercises\":[\"x\"]},{\"name\":\"Vazio\",\"exercises\":[]}]}");
        var r = api("POST", "/api/ai/suggest", "{\"module\":\"TRAINING\",\"goal\":\"ganhar massa\",\"daysPerWeek\":3}");
        assertEquals(200, r.statusCode(), r.body());
        assertTrue(r.body().contains("Treino A") && !r.body().contains("Vazio"), r.body());
        assertEquals(0, jdbc.queryForObject("select count(*) from training_routines", Integer.class), "a suggestion is not saved");
        when(model.generate(anyString(), contains("Goal: dormir"), eq(true))).thenReturn("{\"habits\":[{\"name\":\"Deitar às 22h\",\"frequency\":\"WEEKLY\",\"timesPerWeek\":99}]}");
        var h = api("POST", "/api/ai/suggest", "{\"module\":\"ROUTINE\",\"goal\":\"dormir melhor\"}");
        assertEquals(200, h.statusCode(), h.body());
        assertTrue(h.body().contains("\"frequency\":\"DAILY\"") && h.body().contains("\"timesPerWeek\":7"), "invalid values are corrected: " + h.body());
        assertEquals(400, api("POST", "/api/ai/suggest", "{\"module\":\"FINANCE\",\"goal\":\"x\"}").statusCode());
    }

    @Test @Order(6)
    void notConfiguredAndDailyLimitAndWeeklyCache() throws Exception {
        when(model.configured()).thenReturn(false);
        assertEquals(503, api("POST", "/api/ai/insight", "{\"module\":\"FINANCE\"}").statusCode());
        assertTrue(api("GET", "/api/ai/status", null).body().contains("\"available\":false"));
        when(model.configured()).thenReturn(true);

        second = register("ai2@example.com", "Outra");
        on("ai2@example.com", "ai_finance", "ai_closing");
        when(model.generate(anyString(), anyString(), anyBoolean())).thenReturn("Semana tranquila.");
        assertTrue(as(second, "GET", "/api/ai/weekly", null).body().contains("\"text\":null"));
        assertEquals(200, as(second, "POST", "/api/ai/weekly", null).statusCode());
        assertTrue(as(second, "GET", "/api/ai/weekly", null).body().contains("Semana tranquila."), "cached for the week");
        for (int i = 0; i < 7; i++) assertEquals(200, as(second, "POST", "/api/ai/insight", "{\"module\":\"FINANCE\"}").statusCode(), "call " + i);
        var over = as(second, "POST", "/api/ai/insight", "{\"module\":\"FINANCE\"}");
        assertEquals(429, over.statusCode(), over.body());
        assertTrue(as(second, "GET", "/api/ai/status", null).body().contains("\"usedToday\":8"));
        assertEquals(200, api("GET", "/api/ai/status", null).statusCode(), "the limit is per user");
    }

    @Test @Order(7)
    void weeklyNeedsAtLeastOneModule() throws Exception {
        String third = register("ai3@example.com", "Terceira");
        on("ai3@example.com", "ai_closing");
        assertEquals(409, as(third, "POST", "/api/ai/weekly", null).statusCode());
    }
}
