package app.zimbro.nutrition;

import app.zimbro.config.CurrentUser;
import app.zimbro.nutrition.NutritionService.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/nutrition")
public class NutritionController {
    private final NutritionService svc;
    public NutritionController(NutritionService svc) { this.svc = svc; }

    public record AddBody(String day, List<EntryIn> items) {}

    @PutMapping("/profile") public Day saveProfile(@AuthenticationPrincipal Jwt j, @RequestBody ProfileIn b) { return svc.saveProfile(CurrentUser.id(j), b, Instant.now()); }
    @GetMapping("/day") public Day day(@AuthenticationPrincipal Jwt j, @RequestParam(required = false) String day) { return svc.day(CurrentUser.id(j), day, Instant.now()); }
    @PostMapping("/entries") public Day add(@AuthenticationPrincipal Jwt j, @RequestBody AddBody b) { return svc.add(CurrentUser.id(j), b.day(), b.items(), Instant.now()); }
    @PutMapping("/entries/{id}") public Day update(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody EntryIn b) { return svc.update(CurrentUser.id(j), id, b, Instant.now()); }
    @DeleteMapping("/entries/{id}") public Day remove(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { return svc.remove(CurrentUser.id(j), id, Instant.now()); }
}
