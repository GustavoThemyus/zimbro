package app.zimbro.settings;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

@Entity
@Table(name = "user_settings")
public class UserSettings {
    @Id @Column(name = "user_id") private UUID userId;
    private String theme = "system";
    @Column(name = "theme_pure") private boolean themePure = false;
    private String language = "pt-BR";
    private String timezone = "America/Sao_Paulo";
    @Column(name = "day_start_time") private LocalTime dayStartTime = LocalTime.MIDNIGHT;
    @Column(name = "closing_time") private LocalTime closingTime = LocalTime.of(21, 30);
    @Column(name = "primary_currency") private String primaryCurrency = "BRL";
    @Column(name = "visible_currencies") private String visibleCurrencies = "BRL,USD,EUR";
    @Column(name = "ai_finance") private boolean aiFinance = false;
    @Column(name = "ai_routine") private boolean aiRoutine = false;
    @Column(name = "ai_training") private boolean aiTraining = false;
    @Column(name = "ai_closing") private boolean aiClosing = false;
    @Column(name = "ai_food") private boolean aiFood = false;
    private String accent = "orange";
    private String accent2;
    private String accent3;
    @Column(name = "app_icon") private String appIcon = "light";
    private boolean onboarded = false;
    // the look is changed through the shop (PUT /api/shop/look); here it is only read, so the app can apply it on load
    @Column(name = "work_area", insertable = false, updatable = false) private String workArea;
    @Column(name = "background", insertable = false, updatable = false) private String background;
    @Column(name = "background_on", insertable = false, updatable = false) private Boolean backgroundOn;
    @Column(name = "palette", insertable = false, updatable = false) private String palette;
    @Column(name = "updated_at") private Instant updatedAt = Instant.now();

    protected UserSettings() {}
    public UserSettings(UUID userId, String language) { this.userId = userId; this.language = language; }

    public UUID getUserId() { return userId; }
    public String getTheme() { return theme; }
    public boolean isThemePure() { return themePure; }
    public void setThemePure(boolean v) { this.themePure = v; }
    public String getLanguage() { return language; }
    public String getTimezone() { return timezone; }
    public LocalTime getDayStartTime() { return dayStartTime; }
    public LocalTime getClosingTime() { return closingTime; }
    public String getPrimaryCurrency() { return primaryCurrency; }
    public String getVisibleCurrencies() { return visibleCurrencies; }
    public boolean isAiFinance() { return aiFinance; }
    public boolean isAiRoutine() { return aiRoutine; }
    public boolean isAiTraining() { return aiTraining; }
    public boolean isAiClosing() { return aiClosing; }
    public boolean isAiFood() { return aiFood; }
    public void setAiFood(boolean v) { this.aiFood = v; }
    public String getAccent() { return accent; }
    public String getAccent2() { return accent2; }
    public String getAccent3() { return accent3; }
    public void setAccentMix(String a2, String a3) { this.accent2 = a2; this.accent3 = a3; }
    public String getAppIcon() { return appIcon; }
    public boolean isOnboarded() { return onboarded; }
    public String getWorkArea() { return workArea; }
    public String getBackground() { return background; }
    public boolean isBackgroundOn() { return backgroundOn == null || backgroundOn; }
    public String getPalette() { return palette; }

    public void apply(String theme, String language, String timezone, LocalTime dayStart, LocalTime closing,
                      String primaryCurrency, String visibleCurrencies,
                      String accent, String appIcon,
                      boolean aiFinance, boolean aiRoutine, boolean aiTraining, boolean aiClosing, boolean onboarded) {
        this.accent = accent; this.appIcon = appIcon;
        this.theme = theme; this.language = language; this.timezone = timezone;
        this.dayStartTime = dayStart; this.closingTime = closing;
        this.primaryCurrency = primaryCurrency; this.visibleCurrencies = visibleCurrencies;
        this.aiFinance = aiFinance; this.aiRoutine = aiRoutine; this.aiTraining = aiTraining; this.aiClosing = aiClosing;
        this.onboarded = onboarded; this.updatedAt = Instant.now();
    }
}
