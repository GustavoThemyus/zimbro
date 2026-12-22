package app.zimbro.calendar;

import app.zimbro.config.ApiException;
import app.zimbro.config.CurrentUser;
import app.zimbro.settings.UserSettingsRepository;
import java.time.Instant;
import java.time.ZoneId;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/day")
public class DayController {
    private final UserSettingsRepository settings;
    public DayController(UserSettingsRepository settings) { this.settings = settings; }

    public record DayDto(String today, String weekStart, String zone, boolean closingDue, String closingTime) {}

    @GetMapping
    public DayDto today(@AuthenticationPrincipal Jwt jwt) {
        var s = settings.findById(CurrentUser.id(jwt)).orElseThrow(() -> ApiException.notFound("settings", "Settings not found"));
        ZoneId zone = ZoneId.of(s.getTimezone());
        Instant now = Instant.now();
        var today = DayCalendar.today(now, zone, s.getDayStartTime());
        return new DayDto(today.toString(), DayCalendar.weekStart(today).toString(), zone.getId(),
                DayCalendar.closingDue(now, zone, s.getClosingTime()), s.getClosingTime().toString());
    }
}
