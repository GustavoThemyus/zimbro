package app.zimbro.training;

import app.zimbro.config.CurrentUser;
import app.zimbro.training.TrainingService.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/training")
public class TrainingController {
    private final TrainingService svc;
    private final TechniqueService techniques;
    public TrainingController(TrainingService svc, TechniqueService techniques) { this.svc = svc; this.techniques = techniques; }

    @GetMapping("/overview") public Overview overview(@AuthenticationPrincipal Jwt j) { return svc.overview(CurrentUser.id(j), Instant.now()); }
    @PutMapping("/settings") public Settings settings(@AuthenticationPrincipal Jwt j, @RequestBody Settings in) { return svc.updateSettings(CurrentUser.id(j), in); }

    @GetMapping("/exercises") public List<Exercise> exercises(@AuthenticationPrincipal Jwt j) { return svc.exercises(CurrentUser.id(j)); }
    @PutMapping("/exercises/{id}/muscles") public Exercise muscles(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody MusclesInput in) { return svc.setMuscles(CurrentUser.id(j), id, in); }
    @GetMapping("/exercises/{id}/history") public History history(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { return svc.history(CurrentUser.id(j), id); }

    @GetMapping("/routines") public List<Routine> routines(@AuthenticationPrincipal Jwt j) { return svc.routines(CurrentUser.id(j)); }
    @PostMapping("/routines") @ResponseStatus(HttpStatus.CREATED) public Routine createRoutine(@AuthenticationPrincipal Jwt j, @RequestBody RoutineInput in) { return svc.createRoutine(CurrentUser.id(j), in); }
    @PutMapping("/routines/{id}") public Routine updateRoutine(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody RoutineInput in) { return svc.updateRoutine(CurrentUser.id(j), id, in); }
    @DeleteMapping("/routines/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteRoutine(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.deleteRoutine(CurrentUser.id(j), id); }

    @GetMapping("/sessions") public List<Session> sessions(@AuthenticationPrincipal Jwt j, @RequestParam(defaultValue = "30") int limit) { return svc.sessions(CurrentUser.id(j), limit); }
    @PostMapping("/sessions") @ResponseStatus(HttpStatus.CREATED) public SessionResult log(@AuthenticationPrincipal Jwt j, @RequestBody SessionInput in) { return svc.logSession(CurrentUser.id(j), in, Instant.now()); }
    @DeleteMapping("/sessions/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteSession(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.deleteSession(CurrentUser.id(j), id); }

    @GetMapping("/techniques") public List<TechniqueService.Technique> techniques(@AuthenticationPrincipal Jwt j) { return techniques.list(CurrentUser.id(j)); }
    @PostMapping("/techniques") @ResponseStatus(HttpStatus.CREATED) public TechniqueService.Technique createTechnique(@AuthenticationPrincipal Jwt j, @RequestBody TechniqueService.Input in) { return techniques.create(CurrentUser.id(j), in); }
    @PutMapping("/techniques/{id}") public TechniqueService.Technique updateTechnique(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody TechniqueService.Input in) { return techniques.update(CurrentUser.id(j), id, in); }
    @DeleteMapping("/techniques/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteTechnique(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { techniques.delete(CurrentUser.id(j), id); }
}
