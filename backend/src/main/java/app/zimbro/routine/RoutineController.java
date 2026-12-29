package app.zimbro.routine;

import app.zimbro.config.ApiException;
import app.zimbro.config.CurrentUser;
import app.zimbro.routine.RoutineService.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/routine")
public class RoutineController {
    private final RoutineService svc;
    private final AppointmentService appts;
    public RoutineController(RoutineService svc, AppointmentService appts) { this.svc = svc; this.appts = appts; }

    public record CheckBody(String day, String status) {}
    public record ExcuseBody(String day, Boolean on) {}
    public record LimitBody(Integer wildcardsPerMonth) {}

    private static LocalDate day(String s) {
        try { return LocalDate.parse(s); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid day"); }
    }

    @GetMapping("/month") public Month month(@AuthenticationPrincipal Jwt j, @RequestParam(required = false) String month) { return svc.month(CurrentUser.id(j), month, Instant.now()); }
    @GetMapping("/overview") public Overview overview(@AuthenticationPrincipal Jwt j) { return svc.overview(CurrentUser.id(j), Instant.now()); }

    @GetMapping("/habits") public List<Habit> habits(@AuthenticationPrincipal Jwt j) { return svc.habits(CurrentUser.id(j)); }
    @PostMapping("/habits") @ResponseStatus(HttpStatus.CREATED) public Habit createHabit(@AuthenticationPrincipal Jwt j, @RequestBody HabitInput in) { return svc.createHabit(CurrentUser.id(j), in, Instant.now()); }
    public record OrderBody(List<UUID> ids) {}
    @PutMapping("/habits/order") public List<Habit> reorder(@AuthenticationPrincipal Jwt j, @RequestBody OrderBody b) { return svc.reorderHabits(CurrentUser.id(j), b.ids()); }
    @PutMapping("/habits/{id}") public Habit updateHabit(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody HabitInput in) { return svc.updateHabit(CurrentUser.id(j), id, in); }
    @DeleteMapping("/habits/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteHabit(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.deleteHabit(CurrentUser.id(j), id); }
    @PostMapping("/habits/{id}/check") public CheckResult check(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody CheckBody b) { return svc.check(CurrentUser.id(j), id, day(b.day()), b.status(), Instant.now()); }

    @PostMapping("/excuse") public Wildcards excuse(@AuthenticationPrincipal Jwt j, @RequestBody ExcuseBody b) { return svc.excuse(CurrentUser.id(j), day(b.day()), !Boolean.FALSE.equals(b.on()), Instant.now()); }

    @GetMapping("/settings") public Map<String, Integer> settings(@AuthenticationPrincipal Jwt j) { return Map.of("wildcardsPerMonth", svc.wildcardLimit(CurrentUser.id(j))); }
    @PutMapping("/settings") public Map<String, Integer> setSettings(@AuthenticationPrincipal Jwt j, @RequestBody LimitBody b) {
        if (b.wildcardsPerMonth() == null) throw ApiException.badRequest("validation", "Missing limit");
        return Map.of("wildcardsPerMonth", svc.setWildcardLimit(CurrentUser.id(j), b.wildcardsPerMonth()));
    }

    /** project: only that project's tasks, done ones included however old. */
    @GetMapping("/tasks") public List<Task> tasks(@AuthenticationPrincipal Jwt j, @RequestParam(defaultValue = "true") boolean includeDone, @RequestParam(required = false) UUID project) {
        return project != null ? svc.projectTasks(CurrentUser.id(j), project, Instant.now()) : svc.tasks(CurrentUser.id(j), includeDone, Instant.now());
    }
    @PostMapping("/tasks") @ResponseStatus(HttpStatus.CREATED) public Task createTask(@AuthenticationPrincipal Jwt j, @RequestBody TaskInput in) { return svc.createTask(CurrentUser.id(j), in, Instant.now()); }
    @PutMapping("/tasks/{id}") public Task updateTask(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody TaskInput in) { return svc.updateTask(CurrentUser.id(j), id, in, Instant.now()); }
    @DeleteMapping("/tasks/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteTask(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.deleteTask(CurrentUser.id(j), id, Instant.now()); }
    @PostMapping("/tasks/{id}/complete") public TaskResult complete(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { return svc.completeTask(CurrentUser.id(j), id, Instant.now()); }
    public record StartBody(boolean on) {}
    @PostMapping("/tasks/{id}/start") public Task start(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody StartBody b) { return svc.startTask(CurrentUser.id(j), id, b.on(), Instant.now()); }
    @PostMapping("/tasks/{id}/reopen") public Task reopen(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { return svc.reopenTask(CurrentUser.id(j), id, Instant.now()); }

    /* appointments */
    @GetMapping("/appointments") public List<AppointmentService.Appointment> appointments(@AuthenticationPrincipal Jwt j) { return appts.list(CurrentUser.id(j), Instant.now()); }
    @PostMapping("/appointments") @ResponseStatus(HttpStatus.CREATED) public AppointmentService.Appointment createAppt(@AuthenticationPrincipal Jwt j, @RequestBody AppointmentService.Input in) { return appts.create(CurrentUser.id(j), in, Instant.now()); }
    @PutMapping("/appointments/{id}") public AppointmentService.Appointment updateAppt(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody AppointmentService.Input in) { return appts.update(CurrentUser.id(j), id, in, Instant.now()); }
    @DeleteMapping("/appointments/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteAppt(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { appts.delete(CurrentUser.id(j), id); }
    @PostMapping("/appointments/{id}/done") public AppointmentService.Result doneAppt(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { return appts.done(CurrentUser.id(j), id, Instant.now()); }
    @PostMapping("/appointments/{id}/reopen") public AppointmentService.Appointment reopenAppt(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { return appts.reopen(CurrentUser.id(j), id, Instant.now()); }
}
