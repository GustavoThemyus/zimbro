package app.zimbro.closing;

import app.zimbro.closing.ClosingService.*;
import app.zimbro.config.ApiException;
import app.zimbro.config.CurrentUser;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/closing")
public class ClosingController {
    private final ClosingService service;
    public ClosingController(ClosingService service) { this.service = service; }

    public record SubmitRequest(String day, String topic, List<Answer> answers) {}

    @GetMapping("/questions")
    public List<QuestionDef> questions(@AuthenticationPrincipal Jwt jwt) { return service.list(CurrentUser.id(jwt)); }

    @PostMapping("/questions") @ResponseStatus(HttpStatus.CREATED)
    public QuestionDef create(@AuthenticationPrincipal Jwt jwt, @RequestBody QuestionInput in) { return service.create(CurrentUser.id(jwt), in); }

    @PutMapping("/questions/{id}")
    public QuestionDef update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody QuestionInput in) { return service.update(CurrentUser.id(jwt), id, in); }

    @DeleteMapping("/questions/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) { service.delete(CurrentUser.id(jwt), id); }

    /** Pending days, oldest first. Questions carry no scoring rule: answers are given without knowing what counts. */
    @GetMapping("/month")
    public ClosingService.Month month(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) String month) { return service.month(CurrentUser.id(jwt), month, Instant.now()); }

    @GetMapping("/pending")
    public List<DayPending> pending(@AuthenticationPrincipal Jwt jwt) { return service.pending(CurrentUser.id(jwt), Instant.now()); }

    @PostMapping("/submit")
    public Result submit(@AuthenticationPrincipal Jwt jwt, @RequestBody SubmitRequest req) {
        LocalDate day;
        try { day = LocalDate.parse(req.day()); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid day"); }
        return service.submit(CurrentUser.id(jwt), day, req.topic(), req.answers(), Instant.now());
    }
}
