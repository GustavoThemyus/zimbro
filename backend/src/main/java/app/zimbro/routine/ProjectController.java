package app.zimbro.routine;

import app.zimbro.config.CurrentUser;
import app.zimbro.routine.ProjectService.Project;
import app.zimbro.routine.ProjectService.ProjectInput;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/routine/projects")
public class ProjectController {
    private final ProjectService svc;
    public ProjectController(ProjectService svc) { this.svc = svc; }

    public record ArchiveBody(boolean on) {}

    @GetMapping public List<Project> list(@AuthenticationPrincipal Jwt j) { return svc.list(CurrentUser.id(j)); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED) public Project create(@AuthenticationPrincipal Jwt j, @RequestBody ProjectInput in) { return svc.create(CurrentUser.id(j), in); }
    @PutMapping("/{id}") public Project update(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody ProjectInput in) { return svc.update(CurrentUser.id(j), id, in); }
    @PostMapping("/{id}/archive") public Project archive(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody ArchiveBody b) { return svc.archive(CurrentUser.id(j), id, b.on(), Instant.now()); }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.delete(CurrentUser.id(j), id); }
}
