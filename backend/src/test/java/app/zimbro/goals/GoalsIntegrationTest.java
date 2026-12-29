package app.zimbro.goals;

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
class GoalsIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access, other, stepsGoal, numberGoal, habit;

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
    static String id(HttpResponse<String> r) { return first(r.body(), "\"id\"\\s*:\\s*\"([^\"]*)\""); }
    long tokens() { return jdbc.queryForObject("select tokens from gamification_profile where user_id = (select id from users where email = 'goals@example.com')", Long.class); }
    String register(String email) throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"" + email + "\",\"password\":\"senha-forte-1\",\"displayName\":\"G\",\"language\":\"pt-BR\"}", "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        return first(r.body(), "\"accessToken\"\\s*:\\s*\"([^\"]*)\"");
    }
    /** Step ids of a goal, in order. */
    java.util.List<String> steps(String goalBody) {
        String s = goalBody.substring(goalBody.indexOf("\"steps\":["));
        s = s.substring(0, s.indexOf(']'));
        java.util.List<String> out = new java.util.ArrayList<>();
        Matcher m = Pattern.compile("\"id\":\"([^\"]*)\"").matcher(s);
        while (m.find()) out.add(m.group(1));
        return out;
    }

    @Test @Order(1)
    void createBothKindsAndValidate() throws Exception {
        access = register("goals@example.com");
        other = register("goals-other@example.com");
        assertEquals(400, api("POST", "/api/goals", "{\"area\":\"HOBBY\",\"name\":\"X\",\"mode\":\"STEPS\"}").statusCode());
        assertEquals(400, api("POST", "/api/goals", "{\"area\":\"PERSONAL\",\"name\":\" \",\"mode\":\"STEPS\"}").statusCode());
        assertEquals(400, api("POST", "/api/goals", "{\"area\":\"PERSONAL\",\"name\":\"X\",\"mode\":\"NUMBER\",\"target\":0}").statusCode());
        assertEquals(400, api("POST", "/api/goals", "{\"area\":\"PERSONAL\",\"name\":\"X\",\"mode\":\"STEPS\",\"image\":\"../../x\"}").statusCode());
        var s = api("POST", "/api/goals", "{\"area\":\"PERSONAL\",\"name\":\"Faixa azul\",\"why\":\"Disciplina\",\"mode\":\"STEPS\",\"image\":\"jiujitsu-2\",\"steps\":[\"Treinar 3x por semana\",\"Passar no exame\"]}");
        assertEquals(201, s.statusCode(), s.body());
        stepsGoal = id(s);
        assertEquals(2, steps(s.body()).size());
        assertTrue(s.body().contains("\"image\":\"jiujitsu-2\""), s.body());
        var n = api("POST", "/api/goals", "{\"area\":\"PROFESSIONAL\",\"name\":\"Ler livros\",\"mode\":\"NUMBER\",\"target\":3,\"unit\":\"livros\"}");
        assertEquals(201, n.statusCode(), n.body());
        numberGoal = id(n);
        assertEquals(2, first(api("GET", "/api/goals", null).body(), "^(\\[.*)$").split("\"area\"").length - 1);
        assertEquals("[]", as(other, "GET", "/api/goals", null).body());
    }

    @Test @Order(2)
    void stepsPayReachOnceAndGiveBack() throws Exception {
        var ids = steps(api("GET", "/api/goals", null).body().split("\"name\":\"Ler livros\"")[0]);
        long t0 = tokens();
        var a = api("POST", "/api/goals/steps/" + ids.get(0) + "/check", "{\"done\":true}");
        assertEquals(200, a.statusCode(), a.body());
        assertTrue(a.body().contains("\"reached\":false"), a.body());
        long t1 = tokens();
        assertTrue(t1 > t0, "a step pays");
        assertTrue(api("POST", "/api/goals/steps/" + ids.get(0) + "/check", "{\"done\":true}").body().contains("\"tokens\":0"), "ticking twice pays nothing");
        var b = api("POST", "/api/goals/steps/" + ids.get(1) + "/check", "{\"done\":true}");
        assertTrue(b.body().contains("\"reached\":true"), b.body());
        assertNotNull(jdbc.queryForObject("select completed_on from life_goals where id = ?::uuid", java.sql.Date.class, stepsGoal));
        long t2 = tokens();
        assertTrue(t2 - t1 >= 15, "reaching pays its bonus: " + (t2 - t1));
        var undo = api("POST", "/api/goals/steps/" + ids.get(1) + "/check", "{\"done\":false}");
        assertTrue(undo.body().contains("\"reopened\":true"), undo.body());
        assertEquals(t1, tokens(), "unticking takes back the step and the bonus");
        // a new step on a reached goal reopens it too
        api("POST", "/api/goals/steps/" + ids.get(1) + "/check", "{\"done\":true}");
        var add = api("POST", "/api/goals/" + stepsGoal + "/steps", "{\"title\":\"Competir\"}");
        assertTrue(add.body().contains("\"reopened\":true"), add.body());
        var all = steps(add.body());
        assertEquals(3, all.size());
        var order = api("PUT", "/api/goals/" + stepsGoal + "/steps/order", "{\"ids\":[\"" + all.get(2) + "\",\"" + all.get(0) + "\",\"" + all.get(1) + "\"]}");
        assertEquals(200, order.statusCode(), order.body());
        assertEquals(all.get(2), steps(order.body()).get(0));
        assertEquals(400, api("PUT", "/api/goals/" + stepsGoal + "/steps/order", "{\"ids\":[\"" + all.get(0) + "\"]}").statusCode());
        assertEquals(200, api("PUT", "/api/goals/steps/" + all.get(2), "{\"title\":\"Competir no estadual\"}").statusCode());
        // deleting the only open step reaches the goal again
        var del = api("DELETE", "/api/goals/steps/" + all.get(2), null);
        assertTrue(del.body().contains("\"reached\":true"), del.body());
    }

    @Test @Order(3)
    void numberMovesForwardPaysOncePerDayAndReaches() throws Exception {
        long t0 = tokens();
        var p1 = api("PUT", "/api/goals/" + numberGoal + "/progress", "{\"current\":1}");
        assertEquals(200, p1.statusCode(), p1.body());
        long t1 = tokens();
        assertTrue(t1 > t0);
        api("PUT", "/api/goals/" + numberGoal + "/progress", "{\"current\":2}");
        assertEquals(t1, tokens(), "once per goal per day");
        assertEquals(400, api("PUT", "/api/goals/" + numberGoal + "/progress", "{\"current\":-1}").statusCode());
        assertEquals(400, api("PUT", "/api/goals/" + stepsGoal + "/progress", "{\"current\":1}").statusCode());
        var done = api("PUT", "/api/goals/" + numberGoal + "/progress", "{\"current\":3}");
        assertTrue(done.body().contains("\"reached\":true"), done.body());
        var back = api("PUT", "/api/goals/" + numberGoal + "/progress", "{\"current\":2}");
        assertTrue(back.body().contains("\"reopened\":true"), back.body());
        assertEquals(t1, tokens());
        // raising the target is an edit; a goal can't be left with no part
        assertEquals(400, api("PUT", "/api/goals/" + numberGoal, "{\"area\":\"PROFESSIONAL\",\"name\":\"Ler livros\",\"parts\":{\"steps\":false,\"number\":false,\"money\":false}}").statusCode());
        var edit = api("PUT", "/api/goals/" + numberGoal, "{\"area\":\"PROFESSIONAL\",\"name\":\"Ler livros\",\"target\":2,\"unit\":\"livros\"}");
        assertTrue(edit.body().contains("\"reached\":true"), "lowering the target to where it stands reaches it: " + edit.body());
    }

    @Test @Order(4)
    void habitsPictureAndOwnership() throws Exception {
        var h = api("POST", "/api/routine/habits", "{\"name\":\"Treinar\",\"frequency\":\"DAILY\"}");
        habit = id(h);
        String otherHabit = id(as(other, "POST", "/api/routine/habits", "{\"name\":\"Dele\",\"frequency\":\"DAILY\"}"));
        assertEquals(404, api("PUT", "/api/goals/" + stepsGoal + "/habits", "{\"ids\":[\"" + otherHabit + "\"]}").statusCode());
        var link = api("PUT", "/api/goals/" + stepsGoal + "/habits", "{\"ids\":[\"" + habit + "\"]}");
        assertEquals(200, link.statusCode(), link.body());
        assertTrue(link.body().contains("\"name\":\"Treinar\"") && link.body().contains("\"streak\":0"), link.body());
        assertTrue(link.body().contains("\"createdOn\":\""), link.body());
        // a financial goal links habits the same way, and refuses someone else's
        String fin = id(api("POST", "/api/finance/goals", "{\"name\":\"Reserva\",\"currency\":\"BRL\",\"target\":1000}"));
        assertEquals(404, api("PUT", "/api/finance/goals/" + fin + "/habits", "{\"ids\":[\"" + otherHabit + "\"]}").statusCode());
        assertEquals(404, as(other, "PUT", "/api/finance/goals/" + fin + "/habits", "{\"ids\":[]}").statusCode());
        var finLink = api("PUT", "/api/finance/goals/" + fin + "/habits", "{\"ids\":[\"" + habit + "\"]}");
        assertEquals(200, finLink.statusCode(), finLink.body());
        assertTrue(finLink.body().contains("\"name\":\"Treinar\"") && finLink.body().contains("\"createdOn\":\""), finLink.body());
        // someone else's goal and steps are not found
        assertEquals(404, as(other, "PUT", "/api/goals/" + stepsGoal + "/progress", "{\"current\":1}").statusCode());
        assertEquals(404, as(other, "DELETE", "/api/goals/" + stepsGoal, null).statusCode());
        assertEquals(404, as(other, "GET", "/api/goals/" + stepsGoal + "/image", null).statusCode());
        String sid = steps(api("GET", "/api/goals", null).body().split("\"name\":\"Faixa azul\"")[1]).get(0);
        assertEquals(404, as(other, "POST", "/api/goals/steps/" + sid + "/check", "{\"done\":false}").statusCode());
        // own picture up and back, then removed
        byte[] png = new byte[64]; png[0] = (byte) 0x89; png[1] = 'P'; png[2] = 'N'; png[3] = 'G';
        var up = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/goals/" + numberGoal + "/image"))
            .header("Authorization", "Bearer " + access).header("Content-Type", "image/png").PUT(BodyPublishers.ofByteArray(png)).build(), BodyHandlers.ofString());
        assertEquals(200, up.statusCode(), up.body());
        assertTrue(up.body().contains("\"image\":\"custom\""), up.body());
        var img = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/goals/" + numberGoal + "/image?v=1"))
            .header("Authorization", "Bearer " + access).build(), BodyHandlers.ofByteArray());
        assertEquals(200, img.statusCode());
        assertEquals(64, img.body().length);
        api("PUT", "/api/goals/" + numberGoal, "{\"area\":\"PROFESSIONAL\",\"name\":\"Ler livros\",\"target\":2,\"image\":\"\"}");
        assertEquals(0, jdbc.queryForObject("select count(*) from life_goal_images where goal_id = ?::uuid", Integer.class, numberGoal));
        // a deleted habit leaves the goal; a deleted goal takes its steps along
        assertEquals(204, api("DELETE", "/api/routine/habits/" + habit, null).statusCode());
        assertTrue(api("GET", "/api/goals", null).body().contains("\"habits\":[]"));
        assertTrue(api("GET", "/api/finance/goals", null).body().contains("\"habits\":[]"));
        assertEquals(204, api("DELETE", "/api/goals/" + stepsGoal, null).statusCode());
        assertEquals(0, jdbc.queryForObject("select count(*) from life_goal_steps where goal_id = ?::uuid", Integer.class, stepsGoal));
    }

    @Test @Order(5)
    void goingPastTheTargetPaysAProportionalBonusUntilTheDeadline() throws Exception {
        String deadline = java.time.LocalDate.now().plusDays(30).toString();
        var g = api("POST", "/api/goals", "{\"area\":\"PERSONAL\",\"name\":\"Correr\",\"mode\":\"NUMBER\",\"target\":10,\"unit\":\"km\",\"deadline\":\"" + deadline + "\"}");
        String gid = id(g);
        api("PUT", "/api/goals/" + gid + "/progress", "{\"current\":10}");
        long atTarget = tokens();
        // 50% past the target: half the completion reward again (15 tokens -> 7)
        var over = api("PUT", "/api/goals/" + gid + "/progress", "{\"current\":15}");
        assertEquals(200, over.statusCode(), over.body());
        assertEquals(atTarget + 7, tokens(), over.body());
        assertTrue(over.body().contains("\"bonusTokens\":7"), over.body());
        // way past: capped at double (another 8 to 15 total)
        api("PUT", "/api/goals/" + gid + "/progress", "{\"current\":40}");
        assertEquals(atTarget + 15, tokens());
        // falling back to the target takes the bonus back
        var back = api("PUT", "/api/goals/" + gid + "/progress", "{\"current\":10}");
        assertEquals(atTarget, tokens(), back.body());
        assertTrue(back.body().contains("\"bonusTokens\":0"), back.body());
        // past the deadline nothing more is paid
        jdbc.update("update life_goals set deadline = current_date - 1 where id = ?::uuid", gid);
        api("PUT", "/api/goals/" + gid + "/progress", "{\"current\":20}");
        assertEquals(atTarget, tokens(), "deadline passed: no bonus");
        // no deadline: no bonus either
        var free = id(api("POST", "/api/goals", "{\"area\":\"PERSONAL\",\"name\":\"Sem prazo\",\"mode\":\"NUMBER\",\"target\":2}"));
        api("PUT", "/api/goals/" + free + "/progress", "{\"current\":2}");
        long t = tokens();
        api("PUT", "/api/goals/" + free + "/progress", "{\"current\":4}");
        assertEquals(t, tokens());
    }

    @Test @Order(50)
    void oneGoalCanTouchSeveralAreasAndBeTrackedByStepsNumberAndMoney() throws Exception {
        String t = register("goals-parts@example.com");
        String uid = jdbc.queryForObject("select id::text from users where email = 'goals-parts@example.com'", String.class);
        assertEquals(400, as(t, "POST", "/api/goals", "{\"areas\":[\"PERSONAL\",\"SPORT\"],\"name\":\"X\",\"parts\":{\"steps\":true}}").statusCode());
        assertEquals(400, as(t, "POST", "/api/goals", "{\"areas\":[\"PERSONAL\"],\"name\":\"X\",\"parts\":{\"money\":true}}").statusCode(), "money needs a currency and target");
        var g = as(t, "POST", "/api/goals", "{\"areas\":[\"PERSONAL\",\"FINANCIAL\",\"RELATIONSHIP\"],\"name\":\"Casar\",\"parts\":{\"steps\":true,\"number\":false,\"money\":true},"
            + "\"steps\":[\"Escolher a data\"],\"money\":{\"currency\":\"BRL\",\"target\":100}}");
        assertEquals(201, g.statusCode(), g.body());
        String goal = id(g);
        assertTrue(g.body().contains("\"areas\":[\"PERSONAL\",\"FINANCIAL\",\"RELATIONSHIP\"]"), g.body());
        assertTrue(g.body().contains("\"parts\":{\"steps\":true,\"number\":false,\"money\":true}"), g.body());
        String money = first(g.body(), "\"money\":\\{\"goalId\":\"([^\"]+)\"");
        // the savings goal is a Finance goal like any other, named after the goal, and isn't listed twice
        assertTrue(as(t, "GET", "/api/finance/goals", null).body().contains("\"name\":\"Casar\""));
        assertEquals(1, as(t, "GET", "/api/goals", null).body().split("\"name\":\"Casar\"", -1).length - 1);

        // every part must be reached: the step alone isn't enough
        String step = first(g.body(), "\"steps\":\\[\\{\"id\":\"([^\"]+)\"");
        var s1 = as(t, "POST", "/api/goals/steps/" + step + "/check", "{\"done\":true}");
        assertTrue(s1.body().contains("\"reached\":false"), s1.body());
        // money reached in Finance settles the goal the next time it's read
        jdbc.update("update finance_goals set saved = 100, completed_on = current_date where id = ?::uuid", money);
        as(t, "GET", "/api/goals", null);
        assertNotNull(jdbc.queryForObject("select completed_on from life_goals where id = ?::uuid", java.sql.Date.class, goal), "reached once money is in");
        assertEquals(1, jdbc.queryForObject("select count(*) from life_goal_reward where user_id = ?::uuid and key = ?", Integer.class, uid, "goal:" + goal));

        // a savings goal made in Finance shows up among the goals with the financial area
        String viaFinance = id(as(t, "POST", "/api/finance/goals", "{\"name\":\"Viagem\",\"currency\":\"BRL\",\"target\":500}"));
        String list = as(t, "GET", "/api/goals", null).body();
        assertTrue(list.matches("(?s).*\"areas\":\\[\"FINANCIAL\"\\],\"name\":\"Viagem\".*"), list);
        // a money-only goal pays nothing of its own when reached (Finance pays that)
        jdbc.update("update finance_goals set saved = 500, completed_on = current_date where id = ?::uuid", viaFinance);
        as(t, "GET", "/api/goals", null);
        assertEquals(1, jdbc.queryForObject("select count(*) from life_goal_reward where user_id = ?::uuid and key like 'goal:%'", Integer.class, uid));

        // turning money off keeps the savings goal as a goal of its own; deleting a goal takes its money part with it
        var off = as(t, "PUT", "/api/goals/" + goal, "{\"areas\":[\"PERSONAL\"],\"name\":\"Casar\",\"parts\":{\"steps\":true,\"number\":false,\"money\":false}}");
        assertEquals(200, off.statusCode(), off.body());
        assertEquals(2, as(t, "GET", "/api/goals", null).body().split("\"name\":\"Casar\"", -1).length - 1, "the money became its own goal");
        String moneyGoal = jdbc.queryForObject("select id::text from life_goals where money_goal_id = ?::uuid", String.class, money);
        assertEquals(204, as(t, "DELETE", "/api/goals/" + moneyGoal, null).statusCode());
        assertEquals(0, jdbc.queryForObject("select count(*) from finance_goals where id = ?::uuid", Integer.class, money));
        // a savings goal deleted in Finance takes its money-only goal away
        as(t, "DELETE", "/api/finance/goals/" + viaFinance, null);
        assertFalse(as(t, "GET", "/api/goals", null).body().contains("\"name\":\"Viagem\""));
    }
}
