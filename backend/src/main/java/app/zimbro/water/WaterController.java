package app.zimbro.water;

import app.zimbro.config.CurrentUser;
import app.zimbro.water.WaterService.*;
import java.time.Instant;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/water")
public class WaterController {
    private final WaterService svc;
    public WaterController(WaterService svc) { this.svc = svc; }

    public record MlBody(int ml) {}

    @GetMapping public State state(@AuthenticationPrincipal Jwt j) { return svc.state(CurrentUser.id(j), Instant.now()); }
    @PostMapping public Change add(@AuthenticationPrincipal Jwt j, @RequestBody MlBody b) { return svc.add(CurrentUser.id(j), b.ml(), Instant.now()); }
    @DeleteMapping("/{id}") public Change remove(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { return svc.remove(CurrentUser.id(j), id, Instant.now()); }
    @PutMapping("/goal") public Change goal(@AuthenticationPrincipal Jwt j, @RequestBody MlBody b) { return svc.setGoal(CurrentUser.id(j), b.ml(), Instant.now()); }
}
