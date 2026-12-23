package app.zimbro.reading;

import app.zimbro.config.CurrentUser;
import app.zimbro.reading.ReadingService.*;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/books")
public class ReadingController {
    private final ReadingService svc;
    public ReadingController(ReadingService svc) { this.svc = svc; }

    public record ReadBody(boolean read) {}
    public record PageBody(int page) {}

    @GetMapping public Shelf list(@AuthenticationPrincipal Jwt j) { return svc.list(CurrentUser.id(j), Instant.now()); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED) public Book create(@AuthenticationPrincipal Jwt j, @RequestBody Input in) { return svc.create(CurrentUser.id(j), in, Instant.now()); }
    @PutMapping("/{id}") public Change update(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody Input in) { return svc.update(CurrentUser.id(j), id, in, Instant.now()); }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.delete(CurrentUser.id(j), id); }
    @PostMapping("/{id}/chapters/{n}") public Change chapter(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @PathVariable int n, @RequestBody ReadBody b) { return svc.chapter(CurrentUser.id(j), id, n, b.read(), Instant.now()); }
    @PutMapping("/{id}/page") public Change page(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody PageBody b) { return svc.page(CurrentUser.id(j), id, b.page(), Instant.now()); }
}
