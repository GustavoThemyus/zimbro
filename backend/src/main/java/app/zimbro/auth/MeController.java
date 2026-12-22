package app.zimbro.auth;

import app.zimbro.config.ApiException;
import app.zimbro.config.CurrentUser;
import app.zimbro.photo.UserPhotoRepository;
import app.zimbro.settings.SettingsController;
import app.zimbro.settings.UserSettingsRepository;
import app.zimbro.user.UserRepository;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/me")
public class MeController {
    private final UserRepository users;
    private final UserSettingsRepository settings;
    private final UserPhotoRepository photos;

    public MeController(UserRepository users, UserSettingsRepository settings, UserPhotoRepository photos) {
        this.users = users; this.settings = settings; this.photos = photos;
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
