package app.zimbro.prayer;

import app.zimbro.config.CurrentUser;
import app.zimbro.prayer.PrayerService.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/prayers")
public class PrayerController {
    private final PrayerService svc;
    public PrayerController(PrayerService svc) { this.svc = svc; }

    public record PrayBody(boolean on) {}
    public record NovenaBody(String action) {}
    public record OrderBody(List<UUID> ids) {}

    @GetMapping public Collection list(@AuthenticationPrincipal Jwt j) { return svc.list(CurrentUser.id(j), Instant.now()); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED) public Prayer create(@AuthenticationPrincipal Jwt j, @RequestBody Input in) { return svc.create(CurrentUser.id(j), in, Instant.now()); }
    @PutMapping("/order") public Collection reorder(@AuthenticationPrincipal Jwt j, @RequestBody OrderBody b) { return svc.reorder(CurrentUser.id(j), b.ids(), Instant.now()); }
    @PutMapping("/{id}") public Prayer update(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody Input in) { return svc.update(CurrentUser.id(j), id, in, Instant.now()); }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.delete(CurrentUser.id(j), id); }
    @PostMapping("/{id}/pray") public PrayResult pray(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody PrayBody b) { return svc.pray(CurrentUser.id(j), id, b.on(), Instant.now()); }
    @PostMapping("/{id}/novena") public Prayer novena(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody NovenaBody b) { return svc.novena(CurrentUser.id(j), id, b.action(), Instant.now()); }
}
