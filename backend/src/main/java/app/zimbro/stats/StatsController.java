package app.zimbro.stats;

import app.zimbro.config.CurrentUser;
import app.zimbro.finance.FinanceService;
import java.time.Instant;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

/** Ready-made series for the charts, in the user's own day and currency. */
@RestController
@RequestMapping("/api/stats")
public class StatsController {
    private final StatsService svc;

    public StatsController(StatsService svc) { this.svc = svc; }

    @GetMapping("/finance") public List<FinanceService.MonthPoint> finance(@AuthenticationPrincipal Jwt j, @RequestParam(defaultValue = "12") int months) { return svc.finance(CurrentUser.id(j), months, Instant.now()); }
    @GetMapping("/routine") public StatsService.Routine routine(@AuthenticationPrincipal Jwt j, @RequestParam(defaultValue = "12") int weeks) { return svc.routine(CurrentUser.id(j), weeks, Instant.now()); }
    @GetMapping("/training") public StatsService.Training training(@AuthenticationPrincipal Jwt j, @RequestParam(defaultValue = "12") int weeks) { return svc.training(CurrentUser.id(j), weeks, Instant.now()); }
    @GetMapping("/finance/series") public StatsService.MoneySeries financeSeries(@AuthenticationPrincipal Jwt j, @RequestParam(required = false) String period) { return svc.financeSeries(CurrentUser.id(j), StatsRules.Period.parse(period), Instant.now()); }
    @GetMapping("/routine/series") public StatsService.RoutineSeries routineSeries(@AuthenticationPrincipal Jwt j, @RequestParam(required = false) String period) { return svc.routineSeries(CurrentUser.id(j), StatsRules.Period.parse(period), Instant.now()); }
    @GetMapping("/training/series") public StatsService.TrainingSeries trainingSeries(@AuthenticationPrincipal Jwt j, @RequestParam(required = false) String period) { return svc.trainingSeries(CurrentUser.id(j), StatsRules.Period.parse(period), Instant.now()); }
    @GetMapping("/balance") public StatsService.Balance balance(@AuthenticationPrincipal Jwt j) { return svc.balance(CurrentUser.id(j), Instant.now()); }
}
