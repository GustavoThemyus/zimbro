package app.zimbro.finance;

import app.zimbro.config.CurrentUser;
import app.zimbro.finance.PayService.Plan;
import app.zimbro.finance.PayService.PlanInput;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/finance/pay-plans")
public class PayController {
    private final PayService svc;
    public PayController(PayService svc) { this.svc = svc; }

    public record Receive(String dueOn, UUID txId) {}

    @GetMapping public List<Plan> list(@AuthenticationPrincipal Jwt j) { return svc.list(CurrentUser.id(j), Instant.now()); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED) public Plan create(@AuthenticationPrincipal Jwt j, @RequestBody PlanInput in) { return svc.create(CurrentUser.id(j), in, Instant.now()); }
    @PutMapping("/{id}") public Plan update(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody PlanInput in) { return svc.update(CurrentUser.id(j), id, in, Instant.now()); }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@AuthenticationPrincipal Jwt j, @PathVariable UUID id) { svc.delete(CurrentUser.id(j), id); }
    @PostMapping("/{id}/receive") public Plan receive(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestBody Receive in) { return svc.receive(CurrentUser.id(j), id, in.dueOn(), in.txId(), Instant.now()); }
    @DeleteMapping("/{id}/receive") public Plan unreceive(@AuthenticationPrincipal Jwt j, @PathVariable UUID id, @RequestParam String dueOn) { return svc.unreceive(CurrentUser.id(j), id, dueOn, Instant.now()); }
}
