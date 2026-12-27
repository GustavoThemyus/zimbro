package app.zimbro.auth;

import app.zimbro.config.ApiException;
import app.zimbro.config.CurrentUser;
import app.zimbro.photo.UserPhotoRepository;
import app.zimbro.settings.SettingsController;
import app.zimbro.settings.UserSettingsRepository;
import app.zimbro.user.UserRepository;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/me")
public class MeController {
    private final UserRepository users;
    private final UserSettingsRepository settings;
    private final UserPhotoRepository photos;
    private final AuthService auth;
    private final boolean secure;
    private final String sameSite;

    public MeController(UserRepository users, UserSettingsRepository settings, UserPhotoRepository photos, AuthService auth,
                        @Value("${zimbro.cookie.secure}") boolean secure, @Value("${zimbro.cookie.same-site}") String sameSite) {
        this.users = users; this.settings = settings; this.photos = photos; this.auth = auth; this.secure = secure; this.sameSite = sameSite;
    }

    public record DeleteIn(String password) {}

    /** Deletes the account for good after checking the password, and clears the session cookie. */
    @DeleteMapping @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @RequestBody DeleteIn in, HttpServletResponse res) {
        auth.deleteAccount(CurrentUser.id(jwt), in.password());
        res.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(AuthController.COOKIE, "")
                .httpOnly(true).secure(secure).sameSite(sameSite).path("/api/auth").maxAge(Duration.ZERO).build().toString());
    }

    public record MeDto(String id, String email, String displayName, Long photoVersion, SettingsController.SettingsDto settings) {}

    @GetMapping
    public MeDto me(@AuthenticationPrincipal Jwt jwt) {
        var id = CurrentUser.id(jwt);
        var u = users.findById(id).orElseThrow(() -> ApiException.unauthorized("no_user", "User not found"));
        var s = settings.findById(id).orElseThrow(() -> ApiException.notFound("settings", "Settings not found"));
        Long photoVersion = photos.findById(id).map(p -> p.getUpdatedAt().toEpochMilli()).orElse(null);
        return new MeDto(u.getId().toString(), u.getEmail(), u.getDisplayName(), photoVersion, SettingsController.SettingsDto.from(s));
    }
}
