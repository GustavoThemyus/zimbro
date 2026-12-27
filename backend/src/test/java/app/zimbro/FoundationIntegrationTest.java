package app.zimbro;

import static org.junit.jupiter.api.Assertions.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@Testcontainers
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class FoundationIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @org.springframework.beans.factory.annotation.Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
    @LocalServerPort int port;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access;
    static String refreshCookie;
    static final String EMAIL = "ana@example.com";

    HttpResponse<String> send(String method, String path, String body, String... headers) throws Exception {
        var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .method(method, body == null ? BodyPublishers.noBody() : BodyPublishers.ofString(body));
        for (int i = 0; i < headers.length; i += 2) b.header(headers[i], headers[i + 1]);
        return http.send(b.build(), BodyHandlers.ofString());
    }

    static String json(String s, String key) {
        Matcher m = Pattern.compile("\"" + key + "\"\\s*:\\s*\"([^\"]*)\"").matcher(s);
        assertTrue(m.find(), "missing " + key + " in " + s);
        return m.group(1);
    }

    static String cookieOf(HttpResponse<?> r) {
        return r.headers().allValues("set-cookie").stream().filter(c -> c.startsWith("zimbro_rt=")).findFirst().orElseThrow().split(";")[0];
    }

    @Test @Order(1)
    void protectedEndpointsRejectAnonymous() throws Exception {
        assertEquals(401, send("GET", "/api/me", null).statusCode());
        assertEquals(200, send("GET", "/actuator/health", null).statusCode());
    }

    @Test @Order(2)
    void registerCreatesSessionAndDefaults() throws Exception {
        var r = send("POST", "/api/auth/register",
                "{\"email\":\"" + EMAIL + "\",\"password\":\"senha-forte-1\",\"displayName\":\"Ana\",\"language\":\"en\"}",
                "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        access = json(r.body(), "accessToken");
        refreshCookie = cookieOf(r);
        assertTrue(r.headers().allValues("set-cookie").get(0).contains("HttpOnly"));

        var me = send("GET", "/api/me", null, "Authorization", "Bearer " + access);
        assertEquals(200, me.statusCode(), me.body());
        assertEquals("Ana", json(me.body(), "displayName"));
        assertEquals("en", json(me.body(), "language"));
        assertEquals("BRL", json(me.body(), "primaryCurrency"));
        assertEquals("orange", json(me.body(), "accent"));
        assertEquals("light", json(me.body(), "appIcon"));
    }

    @Test @Order(3)
    void duplicateEmailAndWeakPasswordAreRejected() throws Exception {
        var dup = send("POST", "/api/auth/register",
                "{\"email\":\"ANA@example.com\",\"password\":\"senha-forte-1\",\"displayName\":\"Ana2\"}", "Content-Type", "application/json");
        assertEquals(409, dup.statusCode());
        var weak = send("POST", "/api/auth/register",
                "{\"email\":\"b@example.com\",\"password\":\"123\",\"displayName\":\"B\"}", "Content-Type", "application/json");
        assertEquals(400, weak.statusCode());
    }

    @Test @Order(4)
    void loginRejectsWrongPassword() throws Exception {
        var bad = send("POST", "/api/auth/login", "{\"email\":\"" + EMAIL + "\",\"password\":\"errada-errada\"}", "Content-Type", "application/json");
        assertEquals(401, bad.statusCode());
        var ok = send("POST", "/api/auth/login", "{\"email\":\"" + EMAIL + "\",\"password\":\"senha-forte-1\"}", "Content-Type", "application/json");
        assertEquals(200, ok.statusCode());
    }

    @Test @Order(5)
    void settingsRoundTripAndValidation() throws Exception {
        String body = "{\"theme\":\"dark\",\"language\":\"pt-BR\",\"timezone\":\"America/Sao_Paulo\",\"dayStartTime\":\"04:00\","
                + "\"closingTime\":\"22:15\",\"primaryCurrency\":\"EUR\",\"visibleCurrencies\":[\"BRL\",\"BTC\"],\"accent\":\"green\",\"appIcon\":\"dark\","
                + "\"aiFinance\":true,\"aiRoutine\":false,\"aiTraining\":true,\"aiClosing\":false,\"onboarded\":true}";
        var put = send("PUT", "/api/settings", body, "Authorization", "Bearer " + access, "Content-Type", "application/json");
        assertEquals(200, put.statusCode(), put.body());
        assertTrue(put.body().contains("\"primaryCurrency\":\"EUR\""));
        assertTrue(put.body().contains("[\"EUR\",\"BRL\",\"BTC\"]"), put.body()); // primary forced first
        assertTrue(put.body().contains("\"aiRoutine\":false"));
        assertTrue(put.body().contains("\"accent\":\"green\"") && put.body().contains("\"appIcon\":\"dark\""), put.body());
        var badAccent = send("PUT", "/api/settings", body.replace("\"green\"", "\"magenta\""), "Authorization", "Bearer " + access, "Content-Type", "application/json");
        assertEquals(400, badAccent.statusCode());
        var badIcon = send("PUT", "/api/settings", body.replace("\"dark\",\"aiFinance\"", "\"x\",\"aiFinance\"").replace("\"appIcon\":\"dark\"", "\"appIcon\":\"x\""), "Authorization", "Bearer " + access, "Content-Type", "application/json");
        assertEquals(400, badIcon.statusCode());

        var invalid = send("PUT", "/api/settings", body.replace("America/Sao_Paulo", "Mars/Base"),
                "Authorization", "Bearer " + access, "Content-Type", "application/json");
        assertEquals(400, invalid.statusCode());
        var badCurrency = send("PUT", "/api/settings", body.replace("\"BTC\"", "\"DOGE\""),
                "Authorization", "Bearer " + access, "Content-Type", "application/json");
        assertEquals(400, badCurrency.statusCode());

        // three accents by area: all free and different, or both extra ones off
        String mix = body.replace("\"onboarded\":true}", "\"onboarded\":true,\"accent2\":\"amber\",\"accent3\":\"clay\"}");
        var mixOk = send("PUT", "/api/settings", mix, "Authorization", "Bearer " + access, "Content-Type", "application/json");
        assertEquals(200, mixOk.statusCode(), mixOk.body());
        assertTrue(mixOk.body().contains("\"accent2\":\"amber\"") && mixOk.body().contains("\"accent3\":\"clay\""), mixOk.body());
        var mixRepeat = send("PUT", "/api/settings", mix.replace("\"accent3\":\"clay\"", "\"accent3\":\"green\""), "Authorization", "Bearer " + access, "Content-Type", "application/json");
        assertEquals(400, mixRepeat.statusCode(), "a colour can't repeat");
        var mixHalf = send("PUT", "/api/settings", mix.replace(",\"accent3\":\"clay\"", ""), "Authorization", "Bearer " + access, "Content-Type", "application/json");
        assertEquals(400, mixHalf.statusCode(), "both extra accents or neither");
        var mixShop = send("PUT", "/api/settings", mix.replace("\"accent2\":\"amber\"", "\"accent2\":\"purple\""), "Authorization", "Bearer " + access, "Content-Type", "application/json");
        assertEquals(400, mixShop.statusCode(), "only the free accents");
        var mixOff = send("PUT", "/api/settings", body, "Authorization", "Bearer " + access, "Content-Type", "application/json");
        assertTrue(mixOff.body().contains("\"accent2\":null"), mixOff.body());
    }

    @Test @Order(6)
    void refreshRotatesAndReuseRevokesEverything() throws Exception {
        var noHeader = send("POST", "/api/auth/refresh", null, "Cookie", refreshCookie);
        assertEquals(400, noHeader.statusCode(), "custom header is required (CSRF guard)");

        var r1 = send("POST", "/api/auth/refresh", null, "Cookie", refreshCookie, "X-Zimbro-Client", "web");
        assertEquals(200, r1.statusCode(), r1.body());
        String newCookie = cookieOf(r1);
        assertNotEquals(refreshCookie, newCookie);

        // another tab sending the old cookie right after the swap: a race, so it gets a session and nobody is logged out
        var race = send("POST", "/api/auth/refresh", null, "Cookie", refreshCookie, "X-Zimbro-Client", "web");
        assertEquals(200, race.statusCode(), "a parallel tab within the grace period is not theft");
        var stillIn = send("POST", "/api/auth/refresh", null, "Cookie", newCookie, "X-Zimbro-Client", "web");
        assertEquals(200, stillIn.statusCode(), "the first tab keeps its session");
        String latest = cookieOf(stillIn);

        // the same old cookie long after the swap: theft, every session goes
        jdbc.update("update refresh_tokens set rotated_at = now() - interval '5 minutes' where rotated_at is not null");
        var reuse = send("POST", "/api/auth/refresh", null, "Cookie", refreshCookie, "X-Zimbro-Client", "web");
        assertEquals(401, reuse.statusCode());
        var afterTheft = send("POST", "/api/auth/refresh", null, "Cookie", latest, "X-Zimbro-Client", "web");
        assertEquals(401, afterTheft.statusCode(), "reuse must revoke the whole family");
    }

    @Test @Order(7)
    void photoAcceptsRealImagesOnly() throws Exception {
        byte[] png = Base64.getDecoder().decode(
                "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==");
        assertEquals(200, upload(png, "image/png").statusCode());
        var got = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/me/photo"))
                .header("Authorization", "Bearer " + access).GET().build(), BodyHandlers.ofByteArray());
        assertEquals(200, got.statusCode());
        assertEquals("image/png", got.headers().firstValue("content-type").orElse(""));
        assertEquals(400, upload("not an image at all, just text".getBytes(), "image/png").statusCode());
    }

    @Test @Order(8)
    void dayEndpointFollowsUserDayStartAndGamificationStartsEmpty() throws Exception {
        var day = send("GET", "/api/day", null, "Authorization", "Bearer " + access);
        assertEquals(200, day.statusCode(), day.body());
        assertEquals("America/Sao_Paulo", json(day.body(), "zone"));
        var g = send("GET", "/api/gamification", null, "Authorization", "Bearer " + access);
        assertEquals(200, g.statusCode(), g.body());
        assertTrue(g.body().contains("\"tokens\":0"));
    }

    @Test @Order(9)
    void tickRequiresSecret() throws Exception {
        assertEquals(401, send("POST", "/internal/tick", null).statusCode());
        assertEquals(401, send("POST", "/internal/tick", null, "X-Tick-Secret", "wrong").statusCode());
    }

    private HttpResponse<String> upload(byte[] data, String type) throws Exception {
        String boundary = "----zimbro";
        var head = ("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.png\"\r\nContent-Type: " + type + "\r\n\r\n").getBytes();
        var tail = ("\r\n--" + boundary + "--\r\n").getBytes();
        var all = new byte[head.length + data.length + tail.length];
        System.arraycopy(head, 0, all, 0, head.length);
        System.arraycopy(data, 0, all, head.length, data.length);
        System.arraycopy(tail, 0, all, head.length + data.length, tail.length);
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/me/photo"))
                .header("Authorization", "Bearer " + access).header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .PUT(BodyPublishers.ofByteArray(all)).build(), BodyHandlers.ofString());
    }
    @Test @Order(99)
    void deleteAccountAsksThePasswordAndErasesEverything() throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"bye@example.com\",\"password\":\"senha-forte-1\",\"displayName\":\"Bye\"}", "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        String token = json(r.body(), "accessToken"), cookie = cookieOf(r);
        assertEquals(403, send("DELETE", "/api/me", "{\"password\":\"errada-123\"}", "Authorization", "Bearer " + token, "Content-Type", "application/json").statusCode());
        assertEquals(200, send("GET", "/api/me", null, "Authorization", "Bearer " + token).statusCode(), "a wrong password changes nothing");
        var d = send("DELETE", "/api/me", "{\"password\":\"senha-forte-1\"}", "Authorization", "Bearer " + token, "Content-Type", "application/json");
        assertEquals(204, d.statusCode(), d.body());
        assertTrue(d.headers().allValues("set-cookie").stream().anyMatch(c -> c.startsWith("zimbro_rt=;") && c.contains("Max-Age=0")), "cookie cleared");
        assertEquals(401, send("POST", "/api/auth/refresh", null, "Cookie", cookie, "X-Zimbro-Client", "web").statusCode(), "the old session is gone");
        assertEquals(401, send("POST", "/api/auth/login", "{\"email\":\"bye@example.com\",\"password\":\"senha-forte-1\"}", "Content-Type", "application/json").statusCode(), "the account is gone");
    }

}
