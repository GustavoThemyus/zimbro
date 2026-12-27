package app.zimbro.settings;

import app.zimbro.config.ApiException;
import app.zimbro.config.CurrentUser;
import app.zimbro.user.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class SettingsController {
    private final UserSettingsRepository settings;
    private final UserRepository users;
    private final app.zimbro.shop.ShopService shop;

    public SettingsController(UserSettingsRepository settings, UserRepository users, app.zimbro.shop.ShopService shop) {
        this.settings = settings; this.users = users; this.shop = shop;
    }

    public record SettingsDto(String theme, String language, String timezone, String dayStartTime, String closingTime,
                              String primaryCurrency, List<String> visibleCurrencies, String accent, String appIcon,
                              boolean aiFinance, boolean aiRoutine, boolean aiTraining, boolean aiClosing, boolean onboarded,
                              String workArea, String background, boolean backgroundOn, String palette, boolean themePure,
                              String accent2, String accent3, boolean aiFood) {
        public static SettingsDto from(UserSettings s) {
            return new SettingsDto(s.getTheme(), s.getLanguage(), s.getTimezone(),
                    s.getDayStartTime().toString(), s.getClosingTime().toString(),
                    s.getPrimaryCurrency(), Arrays.asList(s.getVisibleCurrencies().split(",")), s.getAccent(), s.getAppIcon(),
                    s.isAiFinance(), s.isAiRoutine(), s.isAiTraining(), s.isAiClosing(), s.isOnboarded(),
                    s.getWorkArea(), s.getBackground(), s.isBackgroundOn(), s.getPalette(), s.isThemePure(),
                    s.getAccent2(), s.getAccent3(), s.isAiFood());
        }
    }

    public record UpdateSettings(@NotBlank String theme, @NotBlank String language, @NotBlank String timezone,
                                 @NotBlank String dayStartTime, @NotBlank String closingTime,
                                 @NotBlank String primaryCurrency, List<String> visibleCurrencies,
                                 @NotBlank String accent, @NotBlank String appIcon,
                                 boolean aiFinance, boolean aiRoutine, boolean aiTraining, boolean aiClosing,
                                 boolean onboarded, Boolean themePure,
                                 String accent2, String accent3, Boolean aiFood) {}

    public record ProfileUpdate(@NotBlank @Size(max = 80) String displayName) {}

    @GetMapping("/settings")
    public SettingsDto get(@AuthenticationPrincipal Jwt jwt) {
        return SettingsDto.from(load(CurrentUser.id(jwt)));
    }

    @PutMapping("/settings")
    @Transactional
    public SettingsDto update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody UpdateSettings in) {
        SettingsValidator.theme(in.theme());
        SettingsValidator.language(in.language());
        SettingsValidator.timezone(in.timezone());
        // the four base accents are free; the extra ones must have been bought in the shop
        var extra = app.zimbro.shop.ShopItem.byAccent(in.accent());
        if (extra == null) SettingsValidator.accent(in.accent());
        else if (!shop.owns(CurrentUser.id(jwt), extra)) throw ApiException.badRequest("validation", "Accent not owned");
        String a2 = blank(in.accent2()), a3 = blank(in.accent3());
        SettingsValidator.accentMix(in.accent(), a2, a3);
        SettingsValidator.appIcon(in.appIcon());
        String csv = SettingsValidator.visibleCurrencies(in.visibleCurrencies(), in.primaryCurrency());
        LocalTime dayStart = time(in.dayStartTime());
        LocalTime closing = time(in.closingTime());
        UserSettings s = load(CurrentUser.id(jwt));
        s.apply(in.theme(), in.language(), in.timezone(), dayStart, closing, in.primaryCurrency(), csv,
                in.accent(), in.appIcon(), in.aiFinance(), in.aiRoutine(), in.aiTraining(), in.aiClosing(), in.onboarded());
        if (in.themePure() != null) s.setThemePure(in.themePure());
        s.setAccentMix(a2, a3);
        if (in.aiFood() != null) s.setAiFood(in.aiFood());
        return SettingsDto.from(settings.save(s));
    }

    @PutMapping("/me/profile")
    @Transactional
    public void profile(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ProfileUpdate in) {
        var u = users.findById(CurrentUser.id(jwt)).orElseThrow(() -> ApiException.notFound("user", "User not found"));
        u.setDisplayName(in.displayName().trim());
    }

    private UserSettings load(java.util.UUID id) {
        return settings.findById(id).orElseThrow(() -> ApiException.notFound("settings", "Settings not found"));
    }

    private static String blank(String v) { return v == null || v.isBlank() ? null : v; }

    private static LocalTime time(String v) {
        try { return LocalTime.parse(v); } catch (Exception e) { throw ApiException.badRequest("validation", "Invalid time"); }
    }
}
