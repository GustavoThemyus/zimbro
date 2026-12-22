package app.zimbro.closing;

import app.zimbro.config.ApiException;
import app.zimbro.config.CurrentUser;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/push")
public class PushController {
    private final PushSender push;
    public PushController(PushSender push) { this.push = push; }

    public record Keys(String p256dh, String auth) {}
    public record Subscription(String endpoint, Keys keys) {}

    @GetMapping("/config")
    public Map<String, Object> config() { return Map.of("enabled", push.enabled(), "publicKey", push.publicKey()); }

    @PostMapping("/subscribe") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void subscribe(@AuthenticationPrincipal Jwt jwt, @RequestBody Subscription s) {
        if (!push.enabled()) throw ApiException.conflict("push_disabled", "Push is not configured");
        if (s == null || s.endpoint() == null || s.endpoint().length() > 600 || !s.endpoint().startsWith("https://") || s.keys() == null
                || s.keys().p256dh() == null || s.keys().auth() == null)
            throw ApiException.badRequest("validation", "Invalid subscription");
        push.subscribe(CurrentUser.id(jwt), s.endpoint(), s.keys().p256dh(), s.keys().auth());
    }

    @PostMapping("/unsubscribe") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsubscribe(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, String> body) {
        push.unsubscribe(CurrentUser.id(jwt), body.getOrDefault("endpoint", ""));
    }
}
