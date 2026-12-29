package app.zimbro.routine;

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
class ProjectIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access, other, project, t1, t2;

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
    String id(HttpResponse<String> r) { return first(r.body(), "\"id\"\\s*:\\s*\"([^\"]*)\""); }
    String register(String email) throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"" + email + "\",\"password\":\"senha-forte-1\",\"displayName\":\"Pessoa\",\"language\":\"pt-BR\"}", "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        return first(r.body(), "\"accessToken\"\\s*:\\s*\"([^\"]*)\"");
    }
    long tokens() { return jdbc.queryForObject("select tokens from gamification_profile where user_id = (select id from users where email = 'proj@example.com')", Long.class); }
    String task(String title) throws Exception {
        var r = api("POST", "/api/routine/tasks", "{\"title\":\"" + title + "\",\"projectId\":\"" + project + "\"}");
        assertEquals(201, r.statusCode(), r.body());
        return id(r);
    }

    @Test @Order(1)
    void projectsKeepTheirAreaFieldsAndValidate() throws Exception {
        access = register("proj@example.com");
        other = register("proj2@example.com");
        assertEquals(400, api("POST", "/api/routine/projects", "{\"name\":\" \"}").statusCode());
        assertEquals(400, api("POST", "/api/routine/projects", "{\"name\":\"X\",\"area\":\"MAGIC\"}").statusCode());
        assertEquals(400, api("POST", "/api/routine/projects", "{\"name\":\"X\",\"area\":\"LAW\",\"fields\":{\"repo\":\"https://x.dev\"}}").statusCode());
        var p = api("POST", "/api/routine/projects", "{\"name\":\"Ação de cobrança\",\"area\":\"LAW\",\"color\":\"#5FB8A8\",\"deadline\":\"2027-03-01\","
            + "\"fields\":{\"caseNumber\":\"0001234-56.2026\",\"hardDeadline\":\"2027-02-20\",\"court\":\"\"}}");
        assertEquals(201, p.statusCode(), p.body());
        project = id(p);
        assertTrue(p.body().contains("\"caseNumber\":\"0001234-56.2026\""), p.body());
        assertFalse(p.body().contains("\"court\""), "blank fields are dropped: " + p.body());
        assertTrue(p.body().contains("\"color\":\"#5fb8a8\""), p.body());
        // switching area: the old area's keys are refused, the new ones kept
        assertEquals(400, api("PUT", "/api/routine/projects/" + project, "{\"name\":\"Ação\",\"area\":\"TECH\",\"fields\":{\"caseNumber\":\"1\"}}").statusCode());
        var back = api("PUT", "/api/routine/projects/" + project, "{\"name\":\"Ação de cobrança\",\"area\":\"LAW\",\"fields\":{\"caseNumber\":\"0001234-56.2026\"}}");
        assertEquals(200, back.statusCode(), back.body());
        // someone else can't see, change or attach tasks to it
        assertFalse(as(other, "GET", "/api/routine/projects", null).body().contains(project));
        assertEquals(404, as(other, "PUT", "/api/routine/projects/" + project, "{\"name\":\"x\"}").statusCode());
        assertEquals(404, as(other, "POST", "/api/routine/tasks", "{\"title\":\"x\",\"projectId\":\"" + project + "\"}").statusCode());
        assertEquals(404, as(other, "GET", "/api/routine/tasks?project=" + project, null).statusCode());
    }

    @Test @Order(2)
    void closingTheProjectPaysTheBonusOnceAndReopeningTakesItBack() throws Exception {
        t1 = task("Petição inicial");
        t2 = task("Audiência");
        var loose = api("POST", "/api/routine/tasks", "{\"title\":\"Solta\"}");
        var list = api("GET", "/api/routine/tasks?project=" + project, null);
        assertTrue(list.body().contains(t1) && list.body().contains(t2) && !list.body().contains(id(loose)), list.body());

        api("POST", "/api/routine/tasks/" + t1 + "/complete", null);
        long before = tokens();
        var last = api("POST", "/api/routine/tasks/" + t2 + "/complete", null);
        assertEquals(200, last.statusCode(), last.body());
        assertTrue(last.body().contains("\"projectDone\":true"), last.body());
        long after = tokens();
        // task (NORMAL, no date: 2) + project bonus for 2 tasks (5 + 2*2 = 9)
        assertEquals(before + 2 + RoutineRules.projectTokens(2), after);
        var p = api("GET", "/api/routine/projects", null);
        assertTrue(p.body().contains("\"completed\":true") && p.body().contains("\"done\":2"), p.body());

        api("POST", "/api/routine/tasks/" + t2 + "/reopen", null);
        assertEquals(before, tokens(), "reopening takes back the task and the project bonus");
        api("POST", "/api/routine/tasks/" + t2 + "/complete", null);
        assertEquals(after, tokens(), "closing again pays again, once");

        // a new task in a finished project reopens it and takes the bonus back
        String t3 = task("Recurso");
        assertEquals(after - RoutineRules.projectTokens(2), tokens());
        var res = api("POST", "/api/routine/tasks/" + t3 + "/complete", null);
        assertTrue(res.body().contains("\"projectDone\":true"), res.body());
        assertTrue(tokens() > after, "closing with three tasks pays the bigger bonus");
    }

    @Test @Order(3)
    void movingATaskOutAndDeletingTheProject() throws Exception {
        // moving a task out keeps the project complete (the others are done) and the task loose
        var moved = api("PUT", "/api/routine/tasks/" + t1, "{\"title\":\"Petição inicial\",\"projectId\":null}");
        assertEquals(200, moved.statusCode(), moved.body());
        assertTrue(moved.body().contains("\"projectId\":null"), moved.body());
        var archived = api("POST", "/api/routine/projects/" + project + "/archive", "{\"on\":true}");
        assertTrue(archived.body().contains("\"archivedOn\":\""), archived.body());
        long before = tokens();
        assertEquals(204, api("DELETE", "/api/routine/projects/" + project, null).statusCode());
        assertEquals(before, tokens(), "deleting keeps what was paid");
        Integer loose = jdbc.queryForObject("select count(*) from routine_tasks where id = ?::uuid and project_id is null", Integer.class, t2);
        assertEquals(1, loose, "its tasks stay, as loose tasks");
        assertEquals(404, api("GET", "/api/routine/tasks?project=" + project, null).statusCode());
    }
}
