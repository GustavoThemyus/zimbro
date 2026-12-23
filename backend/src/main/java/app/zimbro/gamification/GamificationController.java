package app.zimbro.gamification;

import app.zimbro.achievements.AchievementService;
import app.zimbro.config.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/gamification")
public class GamificationController {
    private final GamificationService service;
    private final AchievementService achievements;

    public GamificationController(GamificationService service, AchievementService achievements) { this.service = service; this.achievements = achievements; }



    public record RulesIn(@Min(0) int graceDays, @Min(0) int penaltyBase, @Min(0) int penaltyDailyCap, @Min(0) int tokenFloor) {}

    @GetMapping
    public GamificationService.Summary summary(@AuthenticationPrincipal Jwt jwt) {
        var id = CurrentUser.id(jwt);
        achievements.evaluateThrottled(id);
        return service.summary(id).withNew(achievements.unseen(id));
    }

    public record CelebratedIn(@Min(1) int level) {}

    @PostMapping("/celebrated")
    public GamificationService.Summary celebrated(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CelebratedIn in) {
        return service.celebrated(CurrentUser.id(jwt), in.level());
    }

    @PutMapping("/rules")
    public GamificationService.Summary rules(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody RulesIn in) {
        var id = CurrentUser.id(jwt);
        service.updateRules(id, in.graceDays(), in.penaltyBase(), in.penaltyDailyCap(), in.tokenFloor());
        return service.summary(id);
    }
}
