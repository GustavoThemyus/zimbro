package app.zimbro.goals;

import app.zimbro.config.CurrentUser;
import app.zimbro.goals.GoalService.*;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

/** Personal and professional goals. Every route checks the goal (or step) is the caller's, else 404. */
@RestController
@RequestMapping("/api/goals")
public class GoalController {
    private final GoalService svc;
    public GoalController(GoalService svc) { this.svc = svc; }

    public record StepBody(String title) {}
    public record CheckBody(Boolean done) {}
    public record ProgressBody(BigDecimal current) {}
    public record IdsBody(List<UUID> ids) {}

    @GetMapping public List<Goal> list(@AuthenticationPrincipal Jwt j) { return svc.goals(CurrentUser.id(j), Instant.now()); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED) public Goal create(@AuthenticationPrincipal Jwt j, @RequestBody GoalInput in) { return svc.create(CurrentUser.id(j), in, Instant.now()); }
    @PutMapping("/{id}") public Change update(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody GoalInput in) { return svc.update(CurrentUser.id(j), id, in, Instant.now()); }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.delete(CurrentUser.id(j), id); }

    @PostMapping("/{id}/steps") public Change addStep(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody StepBody b) { return svc.addStep(CurrentUser.id(j), id, b.title(), Instant.now()); }
    @PutMapping("/{id}/steps/order") public Goal reorder(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody IdsBody b) { return svc.reorderSteps(CurrentUser.id(j), id, b.ids(), Instant.now()); }
    @PutMapping("/steps/{sid}") public Goal renameStep(@AuthenticationPrincipal Jwt j, @PathVariable UUID sid, @RequestBody StepBody b) { return svc.renameStep(CurrentUser.id(j), sid, b.title(), Instant.now()); }
    @DeleteMapping("/steps/{sid}") public Change deleteStep(@AuthenticationPrincipal Jwt j, @PathVariable UUID sid) { return svc.deleteStep(CurrentUser.id(j), sid, Instant.now()); }
    @PostMapping("/steps/{sid}/check") public Change check(@AuthenticationPrincipal Jwt j, @PathVariable UUID sid, @RequestBody CheckBody b) { return svc.checkStep(CurrentUser.id(j), sid, Boolean.TRUE.equals(b.done()), Instant.now()); }

    @PutMapping("/{id}/progress") public Change progress(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody ProgressBody b) { return svc.progress(CurrentUser.id(j), id, b.current(), Instant.now()); }
    @PutMapping("/{id}/habits") public Goal habits(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody IdsBody b) { return svc.linkHabits(CurrentUser.id(j), id, b.ids(), Instant.now()); }

    @PutMapping(value = "/{id}/image", consumes = { "image/webp", "image/jpeg", "image/png" })
    public Goal upload(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody byte[] bytes) { return svc.uploadImage(CurrentUser.id(j), id, bytes, Instant.now()); }
    @GetMapping("/{id}/image")
    public ResponseEntity<byte[]> image(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) {
        var img = svc.image(CurrentUser.id(j), id);
        // the app asks with ?v=<imageVersion>, so a new picture is a new address
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(img.mime())).cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePrivate()).body(img.bytes());
    }
}
