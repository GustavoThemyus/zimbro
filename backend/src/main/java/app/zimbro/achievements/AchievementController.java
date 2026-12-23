package app.zimbro.achievements;

import app.zimbro.config.CurrentUser;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/achievements")
public class AchievementController {
    private final AchievementService service;

    public AchievementController(AchievementService service) { this.service = service; }

    @GetMapping
    public List<AchievementService.Item> list(@AuthenticationPrincipal Jwt jwt) { return service.list(CurrentUser.id(jwt)); }

    @PostMapping("/seen")
    public void seen(@AuthenticationPrincipal Jwt jwt) { service.markSeen(CurrentUser.id(jwt)); }
}
