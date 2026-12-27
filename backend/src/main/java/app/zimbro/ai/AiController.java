package app.zimbro.ai;

import app.zimbro.ai.AiService.*;
import app.zimbro.config.CurrentUser;
import java.time.Instant;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ai")
public class AiController {
    private final AiService svc;
    public AiController(AiService svc) { this.svc = svc; }

    public record ModuleBody(String module) {}
    public record TextBody(String text) {}
    public record SuggestBody(String module, String goal, Integer daysPerWeek) {}

    private static UUID id(Jwt j) { return CurrentUser.id(j); }

    @GetMapping("/status") public Status status(@AuthenticationPrincipal Jwt j) { return svc.status(id(j), Instant.now()); }
    @PostMapping("/insight") public Text insight(@AuthenticationPrincipal Jwt j, @RequestBody ModuleBody b) { return svc.insight(id(j), b.module(), Instant.now()); }
    @PostMapping("/expense") public ExpenseDraft expense(@AuthenticationPrincipal Jwt j, @RequestBody TextBody b) { return svc.expense(id(j), b.text(), Instant.now()); }
    @PostMapping("/food") public FoodDraft food(@AuthenticationPrincipal Jwt j, @RequestBody TextBody b) { return svc.food(id(j), b.text(), Instant.now()); }
    @PostMapping("/suggest") public Suggestion suggest(@AuthenticationPrincipal Jwt j, @RequestBody SuggestBody b) { return svc.suggest(id(j), b.module(), b.goal(), b.daysPerWeek(), Instant.now()); }
    public record ExerciseBody(java.util.UUID exerciseId) {}
    @PostMapping("/exercise-muscles") public app.zimbro.training.TrainingService.Exercise exerciseMuscles(@AuthenticationPrincipal Jwt j, @RequestBody ExerciseBody b) { return svc.exerciseMuscles(id(j), b.exerciseId(), Instant.now()); }
    @GetMapping("/weekly") public Text weeklyCached(@AuthenticationPrincipal Jwt j) { return svc.weeklyCached(id(j), Instant.now()); }
    @PostMapping("/weekly") public Text weekly(@AuthenticationPrincipal Jwt j) { return svc.weekly(id(j), Instant.now()); }
}
