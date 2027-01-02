package app.zimbro.routine;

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
class RoutineIntegrationTest {

    @Container @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired RoutineService routine;
    static final HttpClient http = HttpClient.newHttpClient();
    static String access, other;
    static String habit, habit2, task;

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
    long tokens() { return jdbc.queryForObject("select tokens from gamification_profile where user_id = (select id from users where email = 'rot@example.com')", Long.class); }
    long xp() { return jdbc.queryForObject("select xp_routine from gamification_profile where user_id = (select id from users where email = 'rot@example.com')", Long.class); }
    String today() throws Exception { return first(api("GET", "/api/day", null).body(), "\"today\"\\s*:\\s*\"([^\"]*)\""); }
    String register(String email) throws Exception {
        var r = send("POST", "/api/auth/register", "{\"email\":\"" + email + "\",\"password\":\"senha-forte-1\",\"displayName\":\"R\",\"language\":\"pt-BR\"}", "Content-Type", "application/json");
        assertEquals(200, r.statusCode(), r.body());
        return first(r.body(), "\"accessToken\"\\s*:\\s*\"([^\"]*)\"");
    }

    @Test @Order(1)
    void setUpAndValidation() throws Exception {
        access = register("rot@example.com");
        other = register("rot-other@example.com");
        assertEquals(400, api("POST", "/api/routine/habits", "{\"name\":\" \",\"frequency\":\"DAILY\"}").statusCode());
        assertEquals(400, api("POST", "/api/routine/habits", "{\"name\":\"X\",\"frequency\":\"MONTHLY\"}").statusCode());
        assertEquals(400, api("POST", "/api/routine/habits", "{\"name\":\"X\",\"frequency\":\"WEEKDAYS\",\"weekdays\":\"0000000\"}").statusCode());
        assertEquals(400, api("POST", "/api/routine/habits", "{\"name\":\"X\",\"frequency\":\"TIMES_PER_WEEK\",\"timesPerWeek\":9}").statusCode());
        var h = api("POST", "/api/routine/habits", "{\"name\":\"Ler\",\"icon\":\"book\",\"color\":\"#E8A33D\",\"frequency\":\"DAILY\"}");
        assertEquals(201, h.statusCode(), h.body());
        assertTrue(h.body().contains("\"color\":\"#e8a33d\""), h.body());
        habit = id(h);
        habit2 = id(api("POST", "/api/routine/habits", "{\"name\":\"Alongar\",\"frequency\":\"DAILY\"}"));
    }

    @Test @Order(2)
    void checkRewardsOncePerHabitAndDayAndCanBeUndone() throws Exception {
        long t0 = tokens();
        String d = today();
        var r1 = api("POST", "/api/routine/habits/" + habit + "/check", "{\"day\":\"" + d + "\",\"status\":\"DONE\"}");
        assertEquals(200, r1.statusCode(), r1.body());
        assertTrue(first(r1.body(), "\"tokens\":(\\d+)").compareTo("0") > 0, r1.body());
        long t1 = tokens();
        assertTrue(t1 > t0);
        long x1 = xp();
        var undo = api("POST", "/api/routine/habits/" + habit + "/check", "{\"day\":\"" + d + "\",\"status\":\"NONE\"}");
        assertTrue(undo.body().matches("(?s).*\"tokens\":-\\d+.*"), "unchecking reports what was taken back: " + undo.body());
        assertEquals(t0, tokens(), "unchecking takes the tokens back");
        assertTrue(xp() < x1, "and the XP");
        var again = api("POST", "/api/routine/habits/" + habit + "/check", "{\"day\":\"" + d + "\",\"status\":\"DONE\"}");
        assertFalse(again.body().contains("\"tokens\":0,"), "checking again pays again: " + again.body());
        assertEquals(t1, tokens(), "and only once: same balance as the first time");
        assertEquals(x1, xp());
        assertEquals(400, api("POST", "/api/routine/habits/" + habit + "/check", "{\"day\":\"2999-01-01\",\"status\":\"DONE\"}").statusCode(), "future");
        assertEquals(400, api("POST", "/api/routine/habits/" + habit + "/check", "{\"day\":\"2000-01-01\",\"status\":\"DONE\"}").statusCode(), "too old");
        assertEquals(400, api("POST", "/api/routine/habits/" + habit + "/check", "{\"day\":\"" + d + "\",\"status\":\"MAYBE\"}").statusCode());
    }

    @Test @Order(3)
    void overviewShowsStreakAndWeek() throws Exception {
        var o = api("GET", "/api/routine/overview", null);
        assertEquals(200, o.statusCode(), o.body());
        assertTrue(o.body().contains("\"streak\":1"), o.body());
        assertTrue(o.body().contains("\"status\":\"DONE\""), o.body());
    }

    @Test @Order(4)
    void wildcardsAreLimitedPerMonth() throws Exception {
        assertEquals(400, api("PUT", "/api/routine/settings", "{\"wildcardsPerMonth\":99}").statusCode());
        assertEquals(200, api("PUT", "/api/routine/settings", "{\"wildcardsPerMonth\":1}").statusCode());
        String d = today();
        var skip = api("POST", "/api/routine/habits/" + habit2 + "/check", "{\"day\":\"" + d + "\",\"status\":\"SKIP\"}");
        assertEquals(200, skip.statusCode(), skip.body());
        long t = tokens();
        assertTrue(skip.body().contains("\"tokens\":0"), "a wildcard pays nothing: " + skip.body());
        assertEquals(t, tokens());
        String yesterday = LocalDate.parse(d).minusDays(1).toString();
        var second = api("POST", "/api/routine/habits/" + habit2 + "/check", "{\"day\":\"" + yesterday + "\",\"status\":\"SKIP\"}");
        // yesterday may belong to the previous month at the month boundary; only assert the limit when same month
        if (yesterday.substring(0, 7).equals(d.substring(0, 7))) assertEquals(409, second.statusCode(), second.body());
        // switching today's wildcard to done frees it again
        assertEquals(200, api("POST", "/api/routine/habits/" + habit2 + "/check", "{\"day\":\"" + d + "\",\"status\":\"DONE\"}").statusCode());
        assertEquals(200, api("PUT", "/api/routine/settings", "{\"wildcardsPerMonth\":3}").statusCode());
    }

    @Test @Order(5)
    void tasksRewardOnceAndOverdueIsFlagged() throws Exception {
        assertEquals(400, api("POST", "/api/routine/tasks", "{\"title\":\" \"}").statusCode());
        assertEquals(400, api("POST", "/api/routine/tasks", "{\"title\":\"x\",\"priority\":\"URGENT\"}").statusCode());
        assertEquals(400, api("POST", "/api/routine/tasks", "{\"title\":\"x\",\"dueOn\":\"banana\"}").statusCode());
        var t = api("POST", "/api/routine/tasks", "{\"title\":\"Pagar conta\",\"priority\":\"HIGH\",\"dueOn\":\"" + today() + "\"}");
        assertEquals(201, t.statusCode(), t.body());
        task = id(t);
        var late = api("POST", "/api/routine/tasks", "{\"title\":\"Atrasada\",\"dueOn\":\"2020-01-01\"}");
        assertTrue(late.body().contains("\"overdue\":true"), late.body());
        long t0 = tokens();
        var done = api("POST", "/api/routine/tasks/" + task + "/complete", null);
        assertEquals(200, done.statusCode(), done.body());
        long t1 = tokens();
        assertTrue(t1 > t0, "task reward");
        api("POST", "/api/routine/tasks/" + task + "/reopen", null);
        assertEquals(t0, tokens(), "reopening takes the reward back");
        api("POST", "/api/routine/tasks/" + task + "/reopen", null);
        assertEquals(t0, tokens(), "reopening an open task takes nothing more");
        api("POST", "/api/routine/tasks/" + task + "/complete", null);
        assertEquals(t1, tokens(), "completing again pays the same, once");
    }

    @Test @Order(6)
    void overdueTasksPenalizeSlowlyOncePerDay() throws Exception {
        long before = tokens();
        routine.applyTaskPenalties(Instant.now());
        long after = tokens();
        assertTrue(after <= before);
        routine.applyTaskPenalties(Instant.now());
        assertEquals(after, tokens(), "second run on the same day does nothing");
    }

    @Test @Order(7)
    void closingAsksAboutPendingHabitsAndMarksThemDone() throws Exception {
        String d = today();
        var habit3 = id(api("POST", "/api/routine/habits", "{\"name\":\"Meditar\",\"frequency\":\"DAILY\"}"));
        // force closing time: make "today" closable by asking pending with the day already due is time dependent, so use the previous day
        String y = LocalDate.parse(d).minusDays(1).toString();
        jdbc.update("update routine_habits set created_on = ? where id = ?::uuid", java.sql.Date.valueOf(y), habit3);
        jdbc.update("update users set created_at = now() - interval '5 days' where email = 'rot@example.com'");
        api("GET", "/api/closing/pending", null); // seeds the default questions
        jdbc.update("update closing_questions set created_at = now() - interval '5 days' where user_id = (select id from users where email = 'rot@example.com')");
        var p = api("GET", "/api/closing/pending", null);
        assertEquals(200, p.statusCode(), p.body());
        assertTrue(p.body().contains("Você fez: Meditar?"), p.body());
        var ans = api("POST", "/api/closing/submit", "{\"day\":\"" + y + "\",\"topic\":\"ROUTINE\",\"answers\":[{\"questionId\":\"" + habit3 + "\",\"value\":\"yes\"}]}");
        assertEquals(200, ans.statusCode(), ans.body());
        Integer n = jdbc.queryForObject("select count(*) from routine_habit_logs where habit_id = ?::uuid and day = ?", Integer.class, habit3, java.sql.Date.valueOf(y));
        assertEquals(1, n);
    }

    @Test @Order(8)
    void otherUserCannotTouchMyData() throws Exception {
        assertEquals(404, as(other, "POST", "/api/routine/habits/" + habit + "/check", "{\"day\":\"" + today() + "\",\"status\":\"DONE\"}").statusCode());
        assertEquals(404, as(other, "PUT", "/api/routine/habits/" + habit, "{\"name\":\"x\",\"frequency\":\"DAILY\"}").statusCode());
        assertEquals(404, as(other, "DELETE", "/api/routine/habits/" + habit, null).statusCode());
        assertEquals(404, as(other, "POST", "/api/routine/tasks/" + task + "/complete", null).statusCode());
        assertEquals(404, as(other, "DELETE", "/api/routine/tasks/" + task, null).statusCode());
        assertFalse(as(other, "GET", "/api/routine/overview", null).body().contains("Ler"));
        assertEquals(204, api("DELETE", "/api/routine/habits/" + habit2, null).statusCode());
    }

    @Test @Order(9)
    void habitsKeepAnOptionalShiftAndTheOrderTheUserChose() throws Exception {
        String a = id(api("POST", "/api/routine/habits", "{\"name\":\"Orar\",\"frequency\":\"DAILY\",\"shift\":\"MORNING\"}"));
        String b = id(api("POST", "/api/routine/habits", "{\"name\":\"Treinar\",\"frequency\":\"DAILY\"}"));
        assertEquals(400, api("POST", "/api/routine/habits", "{\"name\":\"x\",\"frequency\":\"DAILY\",\"shift\":\"DAWN\"}").statusCode());
        var list = api("GET", "/api/routine/habits", null).body();
        assertTrue(list.matches("(?s).*\"name\":\"Orar\".*\"shift\":\"MORNING\".*"), list);
        assertTrue(list.matches("(?s).*\"name\":\"Treinar\"[^}]*\"shift\":null.*"), "no shift = any time: " + list);
        var order = api("PUT", "/api/routine/habits/order", "{\"ids\":[\"" + b + "\",\"" + a + "\"]}");
        assertEquals(200, order.statusCode(), order.body());
        assertTrue(order.body().indexOf("Treinar") < order.body().indexOf("Orar"), order.body());
        var ov = api("GET", "/api/routine/overview", null).body();
        assertTrue(ov.indexOf("Treinar") < ov.indexOf("Orar"), "Today follows the order: " + ov);
        assertTrue(ov.matches("(?s).*\"shift\":\"(MORNING|AFTERNOON|NIGHT)\".*"), "current shift: " + ov);
        // clearing the shift
        assertEquals(200, api("PUT", "/api/routine/habits/" + a, "{\"name\":\"Orar\",\"frequency\":\"DAILY\",\"shift\":\"\"}").statusCode());
        assertFalse(api("GET", "/api/routine/habits", null).body().contains("MORNING"));
        assertEquals(400, api("PUT", "/api/routine/habits/order", "{\"ids\":[\"" + a + "\",\"" + a + "\"]}").statusCode(), "repeated id");
        assertEquals(404, as(other, "PUT", "/api/routine/habits/order", "{\"ids\":[\"" + a + "\"]}").statusCode(), "not theirs");
    }

    @Test @Order(10)
    void monthGridHasOneCellPerDayAndATotalPerDay() throws Exception {
        var r = api("GET", "/api/routine/month", null);
        assertEquals(200, r.statusCode(), r.body());
        String month = first(r.body(), "\"month\":\"([0-9-]+)\"");
        int days = java.time.YearMonth.parse(month).lengthOfMonth();
        assertEquals(days, r.body().split("\"editable\"").length - 1, r.body());
        assertTrue(r.body().contains("\"cells\":[\""), r.body());
        assertTrue(r.body().contains("\"streak\":") && r.body().contains("\"prevPct\":"), r.body());
        assertTrue(r.body().contains("\"editable\":true"), "today can be marked: " + r.body());
        assertEquals(200, api("GET", "/api/routine/month?month=" + java.time.YearMonth.parse(month).minusMonths(1), null).statusCode());
        assertEquals(400, api("GET", "/api/routine/month?month=" + java.time.YearMonth.parse(month).plusMonths(1), null).statusCode(), "no future months");
        assertEquals(400, api("GET", "/api/routine/month?month=banana", null).statusCode());
        assertFalse(as(other, "GET", "/api/routine/month", null).body().contains("Treinar"), "only my habits");
    }

    @Test @Order(11)
    void habitsHaveAnAreaOfLife() throws Exception {
        var h = api("POST", "/api/routine/habits", "{\"name\":\"Rezar\",\"frequency\":\"WEEKDAYS\",\"weekdays\":\"0000001\",\"kind\":\"FAITH\"}");
        assertEquals(201, h.statusCode(), h.body());
        assertTrue(h.body().contains("\"kind\":\"FAITH\""), h.body());
        assertTrue(api("POST", "/api/routine/habits", "{\"name\":\"Sem tipo\",\"frequency\":\"WEEKDAYS\",\"weekdays\":\"0000001\"}").body().contains("\"kind\":\"OTHER\""));
        String id = id(h);
        var u = api("PUT", "/api/routine/habits/" + id, "{\"name\":\"Rezar\",\"frequency\":\"WEEKDAYS\",\"weekdays\":\"0000001\",\"kind\":\"MIND\"}");
        assertTrue(u.body().contains("\"kind\":\"MIND\""), u.body());
        assertEquals(400, api("POST", "/api/routine/habits", "{\"name\":\"X\",\"frequency\":\"DAILY\",\"kind\":\"SPORT\"}").statusCode());
        jdbc.update("delete from routine_habits where user_id = (select id from users where email = 'rot@example.com') and name in ('Rezar', 'Sem tipo')");
    }

    @Test @Order(12)
    void aDayStreakCountsDaysWithEveryHabitCoveredAndPaysItsMilestoneOnce() throws Exception {
        String t = register("rot-streak@example.com");
        var day = java.time.LocalDate.parse(today());
        String a = id(as(t, "POST", "/api/routine/habits", "{\"name\":\"A\",\"frequency\":\"DAILY\"}"));
        String b = id(as(t, "POST", "/api/routine/habits", "{\"name\":\"B\",\"frequency\":\"DAILY\"}"));
        jdbc.update("update routine_habits set created_on = ? where id in (?::uuid, ?::uuid)", java.sql.Date.valueOf(day.minusDays(10)), a, b);
        String uid = jdbc.queryForObject("select id::text from users where email = 'rot-streak@example.com'", String.class);
        // six full days before today: both done, except one day where B was skipped (still counts, A was done)
        for (int k = 1; k <= 6; k++) {
            jdbc.update("insert into routine_habit_logs (habit_id, user_id, day, status) values (?::uuid, ?::uuid, ?, 'DONE')", a, uid, java.sql.Date.valueOf(day.minusDays(k)));
            jdbc.update("insert into routine_habit_logs (habit_id, user_id, day, status) values (?::uuid, ?::uuid, ?, ?)", b, uid, java.sql.Date.valueOf(day.minusDays(k)), k == 3 ? "SKIP" : "DONE");
        }
        assertTrue(as(t, "GET", "/api/routine/overview", null).body().contains("\"dayStreak\":6"), "today still open doesn't break it");
        as(t, "POST", "/api/routine/habits/" + a + "/check", "{\"day\":\"" + day + "\",\"status\":\"DONE\"}");
        assertTrue(as(t, "GET", "/api/routine/overview", null).body().contains("\"dayStreak\":6"), "half of today doesn't count yet");
        as(t, "POST", "/api/routine/habits/" + b + "/check", "{\"day\":\"" + day + "\",\"status\":\"DONE\"}");
        assertTrue(as(t, "GET", "/api/routine/overview", null).body().contains("\"dayStreak\":7"));
        String key = "daystreak:7:" + day;
        assertEquals(1, jdbc.queryForObject("select count(*) from routine_reward where key = ?", Integer.class, key), "the 7-day mark pays once");
        as(t, "GET", "/api/routine/overview", null);
        assertEquals(1, jdbc.queryForObject("select count(*) from routine_reward where key = ?", Integer.class, key));
        // unchecking takes it back
        as(t, "POST", "/api/routine/habits/" + b + "/check", "{\"day\":\"" + day + "\",\"status\":\"NONE\"}");
        assertEquals(0, jdbc.queryForObject("select count(*) from routine_reward where key = ?", Integer.class, key));
        // a day with a habit left open breaks it
        jdbc.update("delete from routine_habit_logs where habit_id = ?::uuid and day = ?", b, java.sql.Date.valueOf(day.minusDays(2)));
        assertTrue(as(t, "GET", "/api/routine/overview", null).body().contains("\"dayStreak\":1"));
    }

    @Test @Order(99)
    void uncheckingTakesBackAnAchievementItCompleted() throws Exception {
        var h = api("POST", "/api/routine/habits", "{\"name\":\"Conquista\",\"frequency\":\"DAILY\"}");
        assertEquals(201, h.statusCode(), h.body());
        String hid = id(h);
        java.util.UUID u = jdbc.queryForObject("select id from users where email = 'rot@example.com'", java.util.UUID.class);
        jdbc.update("delete from routine_habit_logs where user_id = ?", u);
        jdbc.update("delete from user_achievements where user_id = ?", u);
        // nine done days in the past; today's check makes ten = bronze of HABITS_DONE
        for (int i = 2; i <= 10; i++) jdbc.update("insert into routine_habit_logs (habit_id, user_id, day, status) values (?::uuid, ?, current_date - ?, 'DONE')", hid, u, i);
        String d = today();
        api("POST", "/api/routine/habits/" + hid + "/check", "{\"day\":\"" + d + "\",\"status\":\"DONE\"}");
        long withDay = tokens();
        assertEquals(200, api("GET", "/api/achievements", null).statusCode());
        assertEquals(1, jdbc.queryForObject("select count(*) from user_achievements where user_id = ? and code = 'HABITS_DONE'", Integer.class, u));
        assertTrue(tokens() > withDay, "the bronze paid");
        // other tiers may be earned by the same call (e.g. NO_WILDCARD_MONTHS right after a month ends): measure from here
        long withBronze = tokens();
        int bronze = jdbc.queryForObject("select coalesce(sum(tokens), 0) from gamification_events where user_id = ? and reason = 'achievement:HABITS_DONE:1'", Integer.class, u);
        api("POST", "/api/routine/habits/" + hid + "/check", "{\"day\":\"" + d + "\",\"status\":\"NONE\"}");
        assertEquals(0, jdbc.queryForObject("select count(*) from user_achievements where user_id = ? and code = 'HABITS_DONE'", Integer.class, u), "tier taken back");
        assertTrue(tokens() < withBronze - bronze, "both the habit reward and the bronze went back: " + tokens() + " vs " + withBronze + " - " + bronze);
    }

    @Test @Order(100)
    void habitCoverDoneTotalAndFormedHabit() throws Exception {
        // a cover is a ready-made key; an unknown one is refused; leaving it out keeps it; "" removes it
        assertEquals(400, api("POST", "/api/routine/habits", "{\"name\":\"Capa\",\"frequency\":\"DAILY\",\"image\":\"nao-existe\"}").statusCode());
        var h = api("POST", "/api/routine/habits", "{\"name\":\"Capa\",\"frequency\":\"DAILY\",\"image\":\"estudo-1\"}");
        assertEquals(201, h.statusCode(), h.body());
        assertTrue(h.body().contains("\"image\":\"estudo-1\""), h.body());
        String hid = id(h);
        var kept = api("PUT", "/api/routine/habits/" + hid, "{\"name\":\"Capa 2\",\"frequency\":\"DAILY\"}");
        assertTrue(kept.body().contains("\"image\":\"estudo-1\""), kept.body());
        var gone = api("PUT", "/api/routine/habits/" + hid, "{\"name\":\"Capa 2\",\"frequency\":\"DAILY\",\"image\":\"\"}");
        assertTrue(gone.body().contains("\"image\":null"), gone.body());
        // 65 done days in the past: today's check is the 66th, which pays the formed bonus once; unchecking gives it back
        java.util.UUID u = jdbc.queryForObject("select id from users where email = 'rot@example.com'", java.util.UUID.class);
        jdbc.update("update routine_habits set created_on = current_date - 80 where id = ?::uuid", hid);
        for (int i = 1; i <= 65; i++) jdbc.update("insert into routine_habit_logs (habit_id, user_id, day, status) values (?::uuid, ?, current_date - ?, 'DONE')", hid, u, i);
        assertTrue(api("GET", "/api/routine/overview", null).body().contains("\"doneTotal\":65"));
        String d = today();
        // the 66-day challenge is opt-in: off by default, so the 66th day pays nothing extra
        assertTrue(gone.body().contains("\"challenge\":false"), gone.body());
        api("POST", "/api/routine/habits/" + hid + "/check", "{\"day\":\"" + d + "\",\"status\":\"DONE\"}");
        assertEquals(0, jdbc.queryForObject("select count(*) from routine_reward where user_id = ? and key = ?", Integer.class, u, "formed:" + hid));
        api("POST", "/api/routine/habits/" + hid + "/check", "{\"day\":\"" + d + "\",\"status\":\"NONE\"}");
        // with it on, the 66th day pays the formed bonus once; leaving challenge out of an update keeps it
        var on = api("PUT", "/api/routine/habits/" + hid, "{\"name\":\"Capa 2\",\"frequency\":\"DAILY\",\"challenge\":true}");
        assertTrue(on.body().contains("\"challenge\":true"), on.body());
        assertTrue(api("PUT", "/api/routine/habits/" + hid, "{\"name\":\"Capa 2\",\"frequency\":\"DAILY\"}").body().contains("\"challenge\":true"));
        var c = api("POST", "/api/routine/habits/" + hid + "/check", "{\"day\":\"" + d + "\",\"status\":\"DONE\"}");
        assertEquals(200, c.statusCode(), c.body());
        assertEquals(1, jdbc.queryForObject("select count(*) from routine_reward where user_id = ? and key = ?", Integer.class, u, "formed:" + hid));
        assertTrue(api("GET", "/api/routine/overview", null).body().contains("\"doneTotal\":66"));
        long before = tokens();
        api("POST", "/api/routine/habits/" + hid + "/check", "{\"day\":\"" + d + "\",\"status\":\"NONE\"}");
        assertEquals(0, jdbc.queryForObject("select count(*) from routine_reward where user_id = ? and key = ?", Integer.class, u, "formed:" + hid));
        assertTrue(tokens() <= before - 10, "the formed bonus went back: " + tokens() + " vs " + before);
        // the overview carries last week to compare with
        assertTrue(api("GET", "/api/routine/overview", null).body().contains("\"lastWeek\":[{"), "last week");
    }

    @Test @Order(101)
    void tasksMoveThroughTheBoard() throws Exception {
        String tid = id(api("POST", "/api/routine/tasks", "{\"title\":\"Quadro\",\"priority\":\"NORMAL\"}"));
        var started = api("POST", "/api/routine/tasks/" + tid + "/start", "{\"on\":true}");
        assertEquals(200, started.statusCode(), started.body());
        assertTrue(started.body().contains("\"startedOn\":\"" + today() + "\""), started.body());
        // done pays as before; reopening keeps it in progress; back to "to do" clears it
        long before = tokens();
        var done = api("POST", "/api/routine/tasks/" + tid + "/complete", null);
        assertTrue(done.body().contains("\"doneOn\":\""), done.body());
        assertTrue(tokens() > before, "done pays");
        assertTrue(api("POST", "/api/routine/tasks/" + tid + "/reopen", null).body().contains("\"startedOn\":\""));
        assertTrue(api("POST", "/api/routine/tasks/" + tid + "/start", "{\"on\":false}").body().contains("\"startedOn\":null"));
        assertEquals(404, as(other, "POST", "/api/routine/tasks/" + tid + "/start", "{\"on\":true}").statusCode());
    }
}
