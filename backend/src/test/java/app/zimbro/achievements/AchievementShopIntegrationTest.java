package app.zimbro.achievements;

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
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@Testcontainers
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class AchievementShopIntegrationTest {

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
                .POST(BodyPublishers.ofString("{\"email\":\"ach@example.com\",\"password\":\"senha-forte-1\",\"displayName\":\"A\",\"language\":\"pt-BR\"}"))
                .header("Content-Type", "application/json").build(), BodyHandlers.ofString());
        assertEquals(200, r.statusCode(), r.body());
        Matcher m = Pattern.compile("\"accessToken\"\\s*:\\s*\"([^\"]*)\"").matcher(r.body());
        assertTrue(m.find());
        access = m.group(1);
        userId = jdbc.queryForObject("select id from users where email = 'ach@example.com'", UUID.class);
        assertEquals(200, api("GET", "/api/gamification", null).statusCode());
    }

    @Test @Order(2)
    void reachingAThresholdPaysOnceAndIsCelebratedOnce() throws Exception {
        var habit = UUID.randomUUID();
        jdbc.update("insert into routine_habits (id, user_id, name, frequency, created_on) values (?,?,?,'DAILY', current_date - 20)", habit, userId, "Ler");
        for (int i = 1; i <= 10; i++)
            jdbc.update("insert into routine_habit_logs (habit_id, user_id, day, status) values (?,?, current_date - ?, 'DONE')", habit, userId, i);
        long before = tokens();
        var r = api("GET", "/api/achievements", null);
        assertEquals(200, r.statusCode(), r.body());
        assertTrue(r.body().contains("\"code\":\"HABITS_DONE\",\"module\":\"ROUTINE\",\"tier\":1"), r.body());
        // ten days in a row also reach Sentinel (7-day streak), Full day and maybe Full week: each bronze pays 10
        int bronzes = jdbc.queryForObject("select count(*) from user_achievements where user_id = ? and tier = 1", Integer.class, userId);
        assertTrue(bronzes >= 3, "habits done, streak and full days: " + bronzes);
        assertEquals(before + 10L * bronzes, tokens(), "each bronze pays 10 tokens");
        long paid = tokens();

        var s = api("GET", "/api/gamification", null).body();
        assertTrue(s.contains("\"code\":\"HABITS_DONE\""), s);
        // evaluating again pays nothing more
        api("GET", "/api/achievements", null);
        assertEquals(paid, tokens());
        assertEquals(200, api("POST", "/api/achievements/seen", null).statusCode());
        assertFalse(api("GET", "/api/gamification", null).body().contains("\"code\":\"HABITS_DONE\""));
    }

    @Test @Order(3)
    void shopChargesChecksRequirementsAndEquips() throws Exception {
        jdbc.update("update gamification_profile set tokens = 100 where user_id = ?", userId);
        assertEquals(409, api("POST", "/api/shop/buy/TITLE_FIRST_UP", null).statusCode(), "270 > 100 tokens");

        jdbc.update("update gamification_profile set tokens = 5000 where user_id = ?", userId);
        var r = api("POST", "/api/shop/buy/TITLE_FIRST_UP", null);
        assertEquals(200, r.statusCode(), r.body());
        assertTrue(r.body().contains("\"title\":\"TITLE_FIRST_UP\""), "first title is worn straight away: " + r.body());
        assertEquals(5000 - 270, tokens());
        assertEquals(409, api("POST", "/api/shop/buy/TITLE_FIRST_UP", null).statusCode(), "already owned");
        assertEquals(409, api("POST", "/api/shop/buy/TITLE_EVERYDAY_ATLAS", null).statusCode(), "needs the Titan rank");
        assertEquals(409, api("POST", "/api/shop/buy/FRAME_BLACK_BELT", null).statusCode(), "needs the belt achievement");
        assertEquals(400, api("PUT", "/api/shop/equip", "{\"title\":null,\"frame\":\"FRAME_GOLD\",\"effects\":true}").statusCode(), "frame not owned");
        assertEquals(404, api("POST", "/api/shop/buy/NOPE", null).statusCode());

        // each effect switches off on its own; leaving the list out keeps it; only effects can be listed
        var off = api("PUT", "/api/shop/equip", "{\"title\":\"TITLE_FIRST_UP\",\"frame\":null,\"effects\":true,\"effectsOff\":[\"EFFECT_LAURELS\"]}");
        assertEquals(200, off.statusCode(), off.body());
        assertTrue(off.body().contains("\"effectsOff\":[\"EFFECT_LAURELS\"]"), off.body());
        var kept = api("PUT", "/api/shop/equip", "{\"title\":\"TITLE_FIRST_UP\",\"frame\":null,\"effects\":true}");
        assertTrue(kept.body().contains("\"effectsOff\":[\"EFFECT_LAURELS\"]"), kept.body());
        assertEquals(400, api("PUT", "/api/shop/equip", "{\"title\":\"TITLE_FIRST_UP\",\"frame\":null,\"effects\":true,\"effectsOff\":[\"TITLE_FIRST_UP\"]}").statusCode());
        var on = api("PUT", "/api/shop/equip", "{\"title\":\"TITLE_FIRST_UP\",\"frame\":null,\"effects\":true,\"effectsOff\":[]}");
        assertTrue(on.body().contains("\"effectsOff\":[]"), on.body());
    }

    @Test @Order(4)
    void extraAccentOnlyAfterBuyingIt() throws Exception {
        var settings = api("GET", "/api/settings", null).body().replaceAll("\"accent\":\"[a-z]+\"", "\"accent\":\"hoplite\"");
        assertEquals(400, api("PUT", "/api/settings", settings).statusCode());
        assertEquals(200, api("POST", "/api/shop/buy/ACCENT_HOPLITE", null).statusCode());
        var ok = api("PUT", "/api/settings", settings);
        assertEquals(200, ok.statusCode(), ok.body());
        assertTrue(ok.body().contains("\"accent\":\"hoplite\""));
    }

    @Test @Order(5)
    void personalRewardsAreRedeemedWithTokens() throws Exception {
        var r = api("POST", "/api/rewards", "{\"name\":\"Pizza no sábado\",\"icon\":\"gift\",\"price\":300,\"archived\":false}");
        assertEquals(200, r.statusCode(), r.body());
        Matcher m = Pattern.compile("\"id\":\"([0-9a-f-]{36})\"").matcher(r.body());
        assertTrue(m.find());
        long before = tokens();
        var red = api("POST", "/api/rewards/" + m.group(1) + "/redeem", null);
        assertEquals(200, red.statusCode(), red.body());
        assertEquals(before - 300, tokens());
        assertTrue(red.body().contains("\"history\":[{"), red.body());
        jdbc.update("update gamification_profile set tokens = 10 where user_id = ?", userId);
        assertEquals(409, api("POST", "/api/rewards/" + m.group(1) + "/redeem", null).statusCode());
    }

    @Test @Order(20)
    void workAreaFreesItsBackgroundAndPalettesAreBought() throws Exception {
        jdbc.update("update gamification_profile set tokens = 5000 where user_id = ?", userId);
        String shop = api("GET", "/api/shop", null).body();
        assertTrue(shop.contains("\"code\":\"TITLE_FIRST_UP\",\"kind\":\"TITLE\",\"rarity\":\"COMMON\""), shop);
        assertTrue(shop.contains("\"code\":\"PALETTE_PORPHYRY\",\"kind\":\"PALETTE\",\"rarity\":\"LEGENDARY\""), shop);
        assertEquals(400, api("PUT", "/api/shop/look", "{\"area\":\"PIRATE\",\"backgroundOn\":true}").statusCode());
        // a background not owned and a palette not bought are refused
        assertEquals(400, api("PUT", "/api/shop/look", "{\"area\":null,\"background\":\"BG_LAW\",\"backgroundOn\":true}").statusCode());
        assertEquals(400, api("PUT", "/api/shop/look", "{\"area\":null,\"backgroundOn\":true,\"palette\":\"PALETTE_STONE\"}").statusCode());
        // choosing an area frees its background and puts it on
        var r = api("PUT", "/api/shop/look", "{\"area\":\"TECH\",\"backgroundOn\":true}");
        assertEquals(200, r.statusCode(), r.body());
        assertTrue(r.body().contains("\"look\":{\"area\":\"TECH\",\"background\":\"BG_TECH\",\"backgroundOn\":true,\"palette\":null}"), r.body());
        assertTrue(r.body().contains("\"code\":\"BG_TECH\",\"kind\":\"BACKGROUND\",\"rarity\":\"RARE\",\"price\":670,\"owned\":true,\"free\":true"), r.body());
        assertTrue(api("GET", "/api/settings", null).body().contains("\"workArea\":\"TECH\",\"background\":\"BG_TECH\",\"backgroundOn\":true"));
        assertEquals(409, api("POST", "/api/shop/buy/BG_TECH", null).statusCode(), "already yours");
        // changing area: the old free one gives way to the new one
        r = api("PUT", "/api/shop/look", "{\"area\":\"HEALTH\",\"background\":\"BG_TECH\",\"backgroundOn\":true}");
        assertTrue(r.body().contains("\"background\":\"BG_HEALTH\""), r.body());
        // bought items can be used; turning the background off keeps the choice
        long before = tokens();
        assertEquals(200, api("POST", "/api/shop/buy/BG_LAW", null).statusCode());
        assertEquals(200, api("POST", "/api/shop/buy/PALETTE_STONE", null).statusCode());
        assertEquals(before - (670 + 470), tokens());
        r = api("PUT", "/api/shop/look", "{\"area\":\"HEALTH\",\"background\":\"BG_LAW\",\"backgroundOn\":false,\"palette\":\"PALETTE_STONE\"}");
        assertTrue(r.body().contains("\"look\":{\"area\":\"HEALTH\",\"background\":\"BG_LAW\",\"backgroundOn\":false,\"palette\":\"PALETTE_STONE\"}"), r.body());
        assertEquals(409, api("POST", "/api/shop/buy/PALETTE_PORPHYRY", null).statusCode(), "legendary needs a rank");
    }
}
