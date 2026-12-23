package app.zimbro.config;

import app.zimbro.closing.ClosingService;
import app.zimbro.closing.PushSender;
import app.zimbro.finance.FinanceService;
import app.zimbro.routine.AppointmentService;
import app.zimbro.routine.RoutineService;
import app.zimbro.fx.FxService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

/**
 * Render's free tier sleeps, so periodic work is driven from outside:
 * an external cron calls this every few minutes. Later phases hook closings,
 * recurring entries and push reminders in here.
 */
@RestController
@RequestMapping("/internal")
public class TickController {
    private final String secret;
    private final FxService fx;
    private final JdbcTemplate jdbc;
    private final ClosingService closing;
    private final PushSender push;
    private final FinanceService finance;
    private final RoutineService routine;
    private final AppointmentService appointments;

    public TickController(@Value("${zimbro.tick.secret}") String secret, FxService fx, JdbcTemplate jdbc,
                          ClosingService closing, PushSender push, FinanceService finance, RoutineService routine, AppointmentService appointments) {
        this.secret = secret; this.fx = fx; this.jdbc = jdbc; this.closing = closing; this.push = push; this.finance = finance; this.routine = routine; this.appointments = appointments;
    }

    @PostMapping("/tick")
    public Map<String, Object> tick(@RequestHeader(value = "X-Tick-Secret", required = false) String given) {
        if (given == null || !MessageDigest.isEqual(given.getBytes(StandardCharsets.UTF_8), secret.getBytes(StandardCharsets.UTF_8)))
            throw ApiException.unauthorized("bad_tick_secret", "Unauthorized");
        int purged = jdbc.update("delete from refresh_tokens where expires_at < now() - interval '7 days'");
        fx.rates(); // refreshes when stale
        Instant now = Instant.now();
        int penalties = closing.applyPenalties(now);
        int financePenalties = finance.applyStreakPenalties(now);
        int routinePenalties = routine.applyTaskPenalties(now);
        int reminded = 0;
        if (push.enabled()) {
            for (var userId : closing.usersToRemind(now)) {
                if (push.send(userId, closing.reminderPayload(userId)) > 0) reminded++;
                closing.markReminded(userId, now);
            }
            for (var d : appointments.dueReminders(now)) if (push.send(d.userId(), AppointmentService.payload(d)) > 0) reminded++;
        }
        return Map.of("ok", true, "at", now.toString(), "purgedTokens", purged, "penalties", penalties, "financePenalties", financePenalties, "routinePenalties", routinePenalties, "reminders", reminded);
    }
}
