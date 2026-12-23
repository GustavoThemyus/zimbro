package app.zimbro.reading;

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
class ReadingIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access, other;
    static String lib, own, pages;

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
    long tokens() { return jdbc.queryForObject("select tokens from gamification_profile where user_id = (select id from users where email = 'read@example.com')", Long.class); }
    long xp() { return jdbc.queryForObject("select xp_routine from gamification_profile where user_id = (select id from users where email = 'read@example.com')", Long.class); }
    String today() throws Exception { return first(api("GET", "/api/day", null).body(), "\"today\"\\s*:\\s*\"([^\"]*)\""); }
    String register(String email) throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"" + email + "\",\"password\":\"senha-forte-1\",\"displayName\":\"R\",\"language\":\"pt-BR\"}", "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        return first(r.body(), "\"accessToken\"\\s*:\\s*\"([^\"]*)\"");
    }

    String book(String json) throws Exception {
        var r = api("POST", "/api/books", json);
        assertEquals(201, r.statusCode(), r.body());
        return id(r);
    }
    String chapter(String id, int n, boolean read) throws Exception {
        var r = api("POST", "/api/books/" + id + "/chapters/" + n, "{\"read\":" + read + "}");
        assertEquals(200, r.statusCode(), r.body());
        return r.body();
    }
    String page(String id, int p) throws Exception {
        var r = api("PUT", "/api/books/" + id + "/page", "{\"page\":" + p + "}");
        assertEquals(200, r.statusCode(), r.body());
        return r.body();
    }

    @Test @Order(1)
    void shelfAndValidation() throws Exception {
        access = register("read@example.com");
        other = register("read-other@example.com");
        assertEquals(400, api("POST", "/api/books", "{\"title\":\" \",\"unit\":\"CHAPTER\",\"total\":3}").statusCode());
        assertEquals(400, api("POST", "/api/books", "{\"title\":\"X\",\"unit\":\"LINE\",\"total\":3}").statusCode());
        assertEquals(400, api("POST", "/api/books", "{\"title\":\"X\",\"unit\":\"CHAPTER\",\"total\":0}").statusCode());
        assertEquals(400, api("POST", "/api/books", "{\"title\":\"X\",\"unit\":\"PAGE\",\"total\":100,\"libraryKey\":\"confissoes\"}").statusCode());
        lib = book("{\"title\":\"Confissões\",\"author\":\"Santo Agostinho\",\"unit\":\"CHAPTER\",\"total\":3,\"libraryKey\":\"confissoes\"}");
        assertEquals(lib, book("{\"title\":\"Confissões\",\"unit\":\"CHAPTER\",\"total\":3,\"libraryKey\":\"confissoes\"}"), "a library book is started once");
        own = book("{\"title\":\"Meu livro\",\"unit\":\"CHAPTER\",\"total\":20}");
        pages = book("{\"title\":\"Paginado\",\"unit\":\"PAGE\",\"total\":100}");
        assertFalse(as(other, "GET", "/api/books", null).body().contains("Confissões"));
        assertEquals(404, as(other, "POST", "/api/books/" + lib + "/chapters/1", "{\"read\":true}").statusCode());
        assertEquals(400, api("POST", "/api/books/" + lib + "/chapters/4", "{\"read\":true}").statusCode());
        assertEquals(400, api("PUT", "/api/books/" + lib + "/page", "{\"page\":3}").statusCode());
    }

    @Test @Order(2)
    void chaptersPayOnceAndFinishingPaysABonus() throws Exception {
        long t0 = tokens();
        String r = chapter(lib, 1, true);
        assertTrue(r.contains("\"read\":[1]") && r.contains("\"readToday\":1") && r.contains("\"tokens\":2"), r);
        assertEquals(t0 + 2, tokens());
        chapter(lib, 1, true);
        assertEquals(t0 + 2, tokens(), "ticking again pays nothing");
        r = chapter(lib, 1, false);
        assertTrue(r.contains("\"tokens\":-2"), r);
        assertEquals(t0, tokens(), "unticking takes it back");
        chapter(lib, 1, true); chapter(lib, 2, true);
        r = chapter(lib, 3, true);
        assertTrue(r.contains("\"finished\":true") && r.contains("\"finishedOn\":\"" + today() + "\"") && r.contains("\"pct\":100"), r);
        assertEquals(t0 + 6 + 15, tokens(), "three chapters and the book");
        r = chapter(lib, 3, false);
        assertTrue(r.contains("\"finishedOn\":null"), r);
        assertEquals(t0 + 4, tokens(), "the bonus goes back with the chapter");
        chapter(lib, 3, true);
        // a library book keeps its size; an own book can shrink, dropping (and taking back) chapters past the end
        assertTrue(api("PUT", "/api/books/" + lib, "{\"title\":\"Confissões\",\"unit\":\"PAGE\",\"total\":900}").body().contains("\"unit\":\"CHAPTER\",\"total\":3"));
        chapter(own, 19, true);
        long t1 = tokens();
        r = api("PUT", "/api/books/" + own, "{\"title\":\"Meu livro\",\"unit\":\"CHAPTER\",\"total\":10}").body();
        assertTrue(r.contains("\"read\":[]") && r.contains("\"tokens\":-2"), r);
        assertEquals(t1 - 2, tokens());
    }

    @Test @Order(3)
    void pagesPayPerTwentyReadToday() throws Exception {
        long t0 = tokens();
        String r = page(pages, 19);
        assertTrue(r.contains("\"readToday\":19") && r.contains("\"tokens\":0"), r);
        r = page(pages, 45);
        assertTrue(r.contains("\"readToday\":45") && r.contains("\"tokens\":4"), r);
        assertEquals(t0 + 4, tokens());
        page(pages, 30);   // going back 15 pages: one block left today
        assertEquals(t0 + 2, tokens());
        r = page(pages, 100);
        assertTrue(r.contains("\"finished\":true") && r.contains("\"pct\":100"), r);
        assertEquals(400, api("PUT", "/api/books/" + pages + "/page", "{\"page\":101}").statusCode());
    }

    @Test @Order(4)
    void dailyCapAndDelete() throws Exception {
        String big = book("{\"title\":\"Grande\",\"unit\":\"CHAPTER\",\"total\":40}");
        long t0 = tokens();
        for (int n = 1; n <= 12; n++) chapter(big, n, true);
        long paid = tokens() - t0;
        // earlier tests already used part of today's cap of 10 chapter-sized rewards
        assertTrue(paid < 24, "capped: " + paid);
        assertEquals(404, as(other, "DELETE", "/api/books/" + big, null).statusCode());
        assertEquals(204, api("DELETE", "/api/books/" + big, null).statusCode());
        assertFalse(api("GET", "/api/books", null).body().contains("Grande"));
    }
}
